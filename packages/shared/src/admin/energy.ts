import { z } from "zod";
import { type AiErrorCode, SCENE_MODEL_KEYS, type SceneModelKey } from "../chats/index.js";
import { energySchema, signedEnergySchema } from "../energy/index.js";

/** The largest markup in percent. */
export const MARKUP_MAX = 1000;
/** The largest RunPod cost of one image in USD. */
export const SCENE_COST_MAX = 10;
/** The largest global daily cap of free model requests. */
export const FREE_DAILY_CAP_MAX = 1_000_000;
export const FREE_MODEL_NAME_MAX = 60;

const markupSchema = z.number().int().min(0).max(MARKUP_MAX);

/** PUT /admin/energy/settings. Each energy value can have 2 decimal places. */
export const energySettingsInputSchema = z.object({
  dailyEnergy: energySchema,
  choicesPrice: energySchema,
  memoryPrice: energySchema,
  sceneModelKey: z.enum(SCENE_MODEL_KEYS),
  /** The markup of each model with no markup of its own and no group default. */
  globalMarkupPercent: markupSchema,
  /** The group defaults. Null means the global markup. */
  textMarkupPercent: markupSchema.nullable(),
  imageMarkupPercent: markupSchema.nullable(),
  freeDailyCap: z.number().int().min(0).max(FREE_DAILY_CAP_MAX),
});

export type EnergySettingsInput = z.input<typeof energySettingsInputSchema>;

const freeModelFields = {
  displayName: z.string().trim().min(1).max(FREE_MODEL_NAME_MAX),
  enabled: z.boolean(),
  isDefault: z.boolean(),
  sortOrder: z.number().int().min(0).max(10_000),
  /** Null means the text default of the settings. */
  markupPercent: markupSchema.nullable(),
  /** Null means the price from OpenRouter. */
  manualEnergyPrice: energySchema.nullable(),
};

/** An OpenRouter model id, such as google/gemma-4-31b-it:free. */
export const openrouterIdSchema = z.string().trim().min(1).max(200);

/** POST /admin/energy/free-models */
export const freeModelCreateSchema = z.object({
  openrouterId: openrouterIdSchema,
  displayName: freeModelFields.displayName,
  enabled: freeModelFields.enabled.default(false),
  isDefault: freeModelFields.isDefault.default(false),
  sortOrder: freeModelFields.sortOrder.default(0),
  markupPercent: freeModelFields.markupPercent.default(null),
  manualEnergyPrice: freeModelFields.manualEnergyPrice.default(null),
});

/** PATCH /admin/energy/free-models/:id. The id of OpenRouter does not change: remove the model and add a new one. */
export const freeModelUpdateSchema = z.object(freeModelFields).partial();

/** POST /admin/energy/free-models/test */
export const freeModelTestSchema = z.object({ openrouterId: openrouterIdSchema });

/** PUT /admin/energy/scene-models/:key */
export const sceneModelInputSchema = z.object({
  costUsd: z.number().min(0).max(SCENE_COST_MAX),
  markupPercent: markupSchema.nullable(),
  enabled: z.boolean(),
});

/**
 * Where the markup in use comes from: the model itself, the default of its group (text or image), or the global
 * markup. A model markup wins over the group default, and the group default wins over the global markup.
 */
export type MarkupSource = "model" | "text" | "image" | "global";

/** The energy values of the admin views are in energy, such as 0.3. The USD values are numbers, such as 0.003. */
export interface AdminEnergySettings {
  dailyEnergy: number;
  choicesPrice: number;
  memoryPrice: number;
  sceneModelKey: SceneModelKey;
  globalMarkupPercent: number;
  textMarkupPercent: number | null;
  imageMarkupPercent: number | null;
  freeDailyCap: number;
  updatedAt: string;
}

/** One row of the free model price table. */
export interface AdminFreeModel {
  id: string;
  openrouterId: string;
  displayName: string;
  enabled: boolean;
  isDefault: boolean;
  sortOrder: number;
  /** The USD prices for each token of the paid version. Null when OpenRouter has no paid version. */
  promptPriceUsd: number | null;
  completionPriceUsd: number | null;
  pricesFetchedAt: string | null;
  /** The markup of the model. Null means the text default. */
  ownMarkupPercent: number | null;
  /** The markup in use: the markup of the model, the text default or the global markup. */
  markupPercent: number;
  markupSource: Extract<MarkupSource, "model" | "text" | "global">;
  manualEnergyPrice: number | null;
  /** The USD cost of one reply. Null with no paid version. */
  costUsd: number | null;
  /** The energy price of one reply. Null when the model has no price, so it cannot be enabled. */
  energyPrice: number | null;
  /** The USD value of the energy price. */
  usdValue: number | null;
}

/** One RunPod image model of the price table. */
export interface AdminSceneModel {
  key: SceneModelKey;
  label: string;
  costUsd: number;
  ownMarkupPercent: number | null;
  markupPercent: number;
  markupSource: Extract<MarkupSource, "model" | "image" | "global">;
  enabled: boolean;
  /** True for the model of the settings. */
  active: boolean;
  energyPrice: number;
  usdValue: number;
}

/** GET /admin/energy */
export interface AdminEnergyView {
  settings: AdminEnergySettings;
  freeModels: AdminFreeModel[];
  sceneModels: AdminSceneModel[];
}

/** The balances that an admin can change. Only a plan renewal sets the plan balance. */
const adjustBucketSchema = z.enum(["daily", "pack"]).default("daily");

/**
 * POST /admin/energy/users/:id/adjust: add an amount (below 0 takes energy away), or set an exact balance. The change
 * goes to the daily balance, or to the pack balance with `bucket: "pack"`.
 */
export const userEnergyAdjustSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("add"), amount: signedEnergySchema, bucket: adjustBucketSchema }),
  z.object({ mode: z.literal("set"), amount: energySchema, bucket: adjustBucketSchema }),
]);

export type UserEnergyAdjustInput = z.input<typeof userEnergyAdjustSchema>;

/** PUT /admin/energy/users/:id/daily. Null means the daily energy of the settings. */
export const userDailyEnergySchema = z.object({ dailyEnergy: energySchema.nullable() });

/** The number of users on one page of the "User energy" tab. */
export const USER_ENERGY_PAGE_SIZE = 10;

/** The query of GET /admin/energy/users: a search on the name, the handle or the email, and the page number. */
export const userEnergyQuerySchema = z.object({
  q: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

/** One user on the "User energy" page. The energy values are in energy. */
export interface AdminUserEnergy {
  id: string;
  name: string;
  handle: string | null;
  email: string;
  role: "user" | "admin";
  /** The balance that the user has now. When a refill is due, it is the daily amount. */
  balance: number;
  /** The daily amount in use: the own daily amount of the user, or the daily energy of the settings. */
  dailyEnergy: number;
  /** The own daily amount. Null means the daily energy of the settings. */
  ownDailyEnergy: number | null;
  /** The plan and pack balances. The daily refill does not change them. */
  planEnergy: number;
  packEnergy: number;
}

/** GET /admin/energy/users: one page of users, the newest first. A page after the last one has no users. */
export interface AdminUserEnergyPage {
  users: AdminUserEnergy[];
  /** The page number, from 1. */
  page: number;
  /** The number of pages. 1 when no user matches. */
  pageCount: number;
  /** The number of users that match the search. */
  total: number;
}

export const ENERGY_REASON_LABELS = {
  reply: "Reply",
  choices: "Reply choices",
  memory: "Memory draft",
  scene: "Scene image",
  refund: "Refund",
  refill: "Daily refill",
  admin: "Admin change",
  purchase: "Energy pack",
  plan_grant: "Plan energy",
  plan_reset: "Plan energy ended",
  reversal: "Refunded pack",
} as const;

export type EnergyReasonName = keyof typeof ENERGY_REASON_LABELS;

/** GET /admin/energy/users/:id/history: one change of the balance. A spend is below 0. */
export interface AdminEnergyEntry {
  id: string;
  amount: number;
  reason: EnergyReasonName;
  createdAt: string;
}

/** POST /admin/energy/free-models/test: one short call to a model. */
export type ModelTestResult =
  | { ok: true; reply: string; latencyMs: number }
  | { ok: false; error: AiErrorCode; message: string };
