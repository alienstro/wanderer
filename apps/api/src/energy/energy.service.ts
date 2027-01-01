import { BadRequestException, HttpException, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { toEnergy } from "@wanderer/shared";
import { sendAppEvent } from "../events/app-events.js";
import type { EnergyBucket, EnergyReason, EnergySettings, Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { type Balances, paidTotal, planSpend } from "./spend-plan.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The reasons of a spend. A refund and a refill add energy. */
export type SpendReason = Extract<EnergyReason, "reply" | "choices" | "memory" | "scene">;

const SPEND_REASONS: SpendReason[] = ["reply", "choices", "memory", "scene"];

/** One energy entry of a spend: the balance that paid and the amount in hundredths. */
export interface SpendEntry {
  id: string;
  bucket: EnergyBucket;
  amount: number;
}

/** One spend that a failed call can give back. `paid` is true when a plan or pack balance paid. */
export interface EnergySpend {
  userId: string;
  chatId: string | null;
  freeModelId: string | null;
  createdAt: Date;
  paid: boolean;
  parts: SpendEntry[];
}

export interface EnergyBalance {
  /** The daily balance in hundredths. */
  balance: number;
  /** The daily amount of this user: an own daily amount, or the daily energy of the settings. */
  dailyEnergy: number;
  /** The plan and pack balances in hundredths. The refill does not change them. */
  planEnergy: number;
  packEnergy: number;
  nextRefillAt: Date;
}

/**
 * An admin change of a balance in hundredths: add an amount (below 0 takes energy away), or set an exact balance.
 * The change goes to the daily balance, or to the pack balance when `bucket` is "pack".
 */
export type EnergyAdjustment = { mode: "add" | "set"; amount: number; bucket?: "daily" | "pack" };

/** The `users` column of each balance. */
const COLUMN = { daily: "energy", plan: "planEnergy", pack: "packEnergy" } as const;

/** 00:00 UTC of the day of `now`. The balance refills at this time each day. */
export function dayStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function nextRefill(now: Date): Date {
  return new Date(dayStart(now).getTime() + DAY_MS);
}

/**
 * Adds pack energy, or takes it away after a refund, in the transaction of the caller. The balance can go below 0.
 * The increment is atomic, so it needs no lock. The user must exist.
 */
export async function changePackEnergy(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number,
  reason: "purchase" | "reversal",
): Promise<void> {
  await tx.user.update({ where: { id: userId }, data: { packEnergy: { increment: amount } } });
  await tx.energyEntry.create({ data: { userId, amount, reason, bucket: "pack" } });
}

/**
 * Starts a plan period with `amount` of plan energy, or ends the plan with 0, in the transaction of the caller. The
 * plan energy that is left goes away first. The user must exist.
 */
export async function setPlanEnergy(tx: Prisma.TransactionClient, userId: string, amount: number): Promise<void> {
  const [row] = await tx.$queryRaw<Array<{ plan_energy: number }>>`
    SELECT plan_energy FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  const left = row?.plan_energy ?? 0;
  await tx.user.update({ where: { id: userId }, data: { planEnergy: amount } });
  if (left > 0) {
    await tx.energyEntry.create({ data: { userId, amount: -left, reason: "plan_reset", bucket: "plan" } });
  }
  if (amount > 0) {
    await tx.energyEntry.create({ data: { userId, amount, reason: "plan_grant", bucket: "plan" } });
  }
}

/**
 * Keeps the energy balance of each user and its ledger. Each change of `users.energy` and its `energy_entries` row
 * go in one transaction. The transaction locks the user row first, so two actions at the same time cannot both
 * spend the last energy.
 */
@Injectable()
export class EnergyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emitter: EventEmitter2,
  ) {}

  /** The admin values. The API reads the row at each action, so a change needs no restart. */
  settings(): Promise<EnergySettings> {
    return this.prisma.energySettings.findUniqueOrThrow({ where: { id: 1 } });
  }

  /** The balance after a refill that is due. */
  async balance(userId: string): Promise<EnergyBalance> {
    const now = new Date();
    const { dailyEnergy } = await this.settings();
    const result = await this.prisma.$transaction((tx) => this.lockAndRefill(tx, userId, dailyEnergy, now));
    return { ...result, nextRefillAt: nextRefill(now) };
  }

  /**
   * An admin change of the balance of a user. A due refill comes first, so the next action of the user does not
   * replace the change. A daily change lasts until the next refill. A pack change stays. A result below 0 gives
   * 400 energy_below_zero.
   */
  async adjust(userId: string, change: EnergyAdjustment): Promise<{ before: number; after: number }> {
    const now = new Date();
    const bucket = change.bucket ?? "daily";
    const { dailyEnergy } = await this.settings();
    return this.prisma.$transaction(async (tx) => {
      const balances = await this.lockAndRefill(tx, userId, dailyEnergy, now);
      const before = bucket === "pack" ? balances.packEnergy : balances.balance;
      const after = change.mode === "add" ? before + change.amount : change.amount;
      if (after < 0) {
        throw new BadRequestException({ error: "energy_below_zero" });
      }
      await tx.user.update({ where: { id: userId }, data: { [COLUMN[bucket]]: after } });
      await tx.energyEntry.create({ data: { userId, amount: after - before, reason: "admin", bucket, createdAt: now } });
      return { before, after };
    });
  }

  /** Sets the own daily amount of a user, in hundredths. Null uses the daily energy of the settings again. */
  async setDailyEnergy(userId: string, dailyEnergy: number | null): Promise<void> {
    await this.prisma.user.update({ where: { id: userId }, data: { dailyEnergy } });
  }

  /**
   * Takes the price before the model call. A balance below the price gives 429 `energy_low` with the balance, the
   * price and the next refill time, and records an `energy_too_low` event. A price of 0 also saves a row, so the
   * admin overview counts each free model call.
   */
  async spend(
    userId: string,
    price: number,
    reason: SpendReason,
    links: { chatId?: string; freeModelId?: string } = {},
    options: { dailyAllowed?: boolean } = {},
  ): Promise<EnergySpend> {
    const now = new Date();
    const dailyAllowed = options.dailyAllowed ?? true;
    const { dailyEnergy } = await this.settings();
    const result = await this.prisma.$transaction(async (tx) => {
      const { balance, planEnergy, packEnergy } = await this.lockAndRefill(tx, userId, dailyEnergy, now);
      const balances: Balances = { daily: balance, plan: planEnergy, pack: packEnergy };
      const plan = planSpend(balances, price, dailyAllowed);
      if (!plan) {
        // The daily balance never splits with a paid balance, so the most that one spend can use is the larger one.
        return { ok: false as const, most: Math.max(dailyAllowed ? balance : 0, paidTotal(balances)) };
      }
      const data: Prisma.UserUpdateManyMutationInput = {};
      for (const part of plan) {
        data[COLUMN[part.bucket]] = { decrement: part.amount };
      }
      // The row lock already orders the spends. The conditions are a second guard, next to the CHECKs of the columns.
      const daily = plan.find((part) => part.bucket === "daily")?.amount ?? 0;
      const fromPlan = plan.find((part) => part.bucket === "plan")?.amount ?? 0;
      await tx.user.updateMany({ where: { id: userId, energy: { gte: daily }, planEnergy: { gte: fromPlan } }, data });
      const parts: SpendEntry[] = [];
      for (const part of plan) {
        const entry = await tx.energyEntry.create({
          data: {
            userId,
            amount: -part.amount,
            reason,
            bucket: part.bucket,
            chatId: links.chatId,
            freeModelId: links.freeModelId,
            createdAt: now,
          },
        });
        parts.push({ id: entry.id, bucket: part.bucket, amount: part.amount });
      }
      return { ok: true as const, parts };
    });
    if (!result.ok) {
      await sendAppEvent(this.emitter, "energy_too_low", { userId, reason });
      throw new HttpException(
        { error: "energy_low", balance: toEnergy(result.most), price: toEnergy(price), nextRefillAt: nextRefill(now).toISOString() },
        429,
      );
    }
    const { parts } = result;
    return {
      userId,
      chatId: links.chatId ?? null,
      freeModelId: links.freeModelId ?? null,
      createdAt: now,
      paid: parts.some((part) => part.bucket !== "daily"),
      parts,
    };
  }

  /**
   * Gives a spend back when the call gave the user no result. A second refund of one spend does nothing. After a
   * refill, the daily balance is already full, so a daily refund row has the amount 0. A plan or pack part always
   * comes back, because the refill does not change these balances.
   */
  async refund(spend: EnergySpend): Promise<void> {
    const first = spend.parts[0];
    if (!first) {
      return;
    }
    await this.prisma.$transaction(async (tx) => {
      const user = await this.lock(tx, spend.userId);
      if (!user || (await tx.energyEntry.findUnique({ where: { refundOfId: first.id }, select: { id: true } }))) {
        return;
      }
      const refilledAfter = user.energy_refilled_at !== null && user.energy_refilled_at > spend.createdAt;
      for (const part of spend.parts) {
        const amount = part.bucket === "daily" && refilledAfter ? 0 : part.amount;
        if (amount > 0) {
          await tx.user.update({ where: { id: spend.userId }, data: { [COLUMN[part.bucket]]: { increment: amount } } });
        }
        await tx.energyEntry.create({
          data: {
            userId: spend.userId,
            amount,
            reason: "refund",
            bucket: part.bucket,
            chatId: spend.chatId,
            freeModelId: spend.freeModelId,
            refundOfId: part.id,
          },
        });
      }
    });
  }

  /**
   * The free model calls of all users since 00:00 UTC, for the global daily cap. Only a daily spend calls the free
   * model, so a plan or pack spend does not count.
   */
  freeRequestsToday(): Promise<number> {
    return this.prisma.energyEntry.count({
      where: {
        reason: { in: SPEND_REASONS },
        bucket: "daily",
        freeModelId: { not: null },
        createdAt: { gte: dayStart(new Date()) },
      },
    });
  }

  private async lock(tx: Prisma.TransactionClient, userId: string) {
    const [row] = await tx.$queryRaw<
      Array<{
        energy: number;
        energy_refilled_at: Date | null;
        daily_energy: number | null;
        plan_energy: number;
        pack_energy: number;
      }>
    >`
      SELECT energy, energy_refilled_at, daily_energy, plan_energy, pack_energy FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
    return row ?? null;
  }

  /**
   * Locks the user row, refills the daily balance when the last refill was before 00:00 UTC, and gives the three
   * balances with the daily amount of the user. An own daily amount of the user wins over the daily energy of the
   * settings. The refill does not change the plan and pack balances.
   */
  private async lockAndRefill(
    tx: Prisma.TransactionClient,
    userId: string,
    globalDaily: number,
    now: Date,
  ): Promise<{ balance: number; dailyEnergy: number; planEnergy: number; packEnergy: number }> {
    const user = await this.lock(tx, userId);
    if (!user) {
      throw new HttpException({ error: "unauthorized" }, 401);
    }
    const dailyEnergy = user.daily_energy ?? globalDaily;
    const paid = { planEnergy: user.plan_energy, packEnergy: user.pack_energy };
    if (user.energy_refilled_at !== null && user.energy_refilled_at >= dayStart(now)) {
      return { balance: user.energy, dailyEnergy, ...paid };
    }
    await tx.user.update({ where: { id: userId }, data: { energy: dailyEnergy, energyRefilledAt: now } });
    await tx.energyEntry.create({ data: { userId, amount: dailyEnergy - user.energy, reason: "refill", createdAt: now } });
    return { balance: dailyEnergy, dailyEnergy, ...paid };
  }
}
