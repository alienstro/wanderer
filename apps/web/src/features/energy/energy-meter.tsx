import type { EnergyView } from "@wanderer/shared";
import Link from "next/link";
import { BoltIcon } from "@/components/ui/icons";
import { paidEnergyLines, refillTimeText, totalEnergy } from "./energy-text";

/** A user with an own model spends energy only on scene images. */
function energyLabel(energy: EnergyView): string {
  return energy.model === "free" ? "Energy" : "Energy for scenes";
}

/** The part of the bar that the balance fills, from 0% to 100%. An admin can give more than the daily amount. */
function fillPercent(energy: EnergyView): number {
  if (energy.dailyEnergy <= 0) {
    return 0;
  }
  return Math.min(Math.max((energy.balance / energy.dailyEnergy) * 100, 0), 100);
}

/** The paid balances as text, such as " Plan 3. Pack 5.". Empty when both are 0. */
function paidText(energy: EnergyView): string {
  return paidEnergyLines(energy)
    .map((line) => ` ${line.label} ${line.value}.`)
    .join("");
}

/** The energy lines of the "You" page: the label and "12 / 50", a bar, the paid balances, and the refill time. */
export function EnergyMeter({ energy }: { energy: EnergyView }) {
  const percent = fillPercent(energy);
  return (
    <span className="flex flex-col gap-2">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-soft">{energyLabel(energy)}</span>
        <span className="font-semibold">
          {energy.balance} / {energy.dailyEnergy}
        </span>
      </span>
      <span className="block h-2 overflow-hidden rounded bg-(--color-current)">
        <span
          role="meter"
          aria-label="Energy"
          aria-valuemin={0}
          aria-valuemax={energy.dailyEnergy}
          aria-valuenow={Math.min(energy.balance, energy.dailyEnergy)}
          className="block h-full rounded bg-accent"
          style={{ width: `${Math.round(percent)}%` }}
        />
      </span>
      {paidEnergyLines(energy).map((line) => (
        <span key={line.label} className="flex items-baseline justify-between gap-2 text-[15px]">
          <span className="text-muted">{line.label}</span>
          <span className="font-semibold">{line.value}</span>
        </span>
      ))}
      <span className="text-[15px] text-muted">Refills at {refillTimeText(energy.nextRefillAt)}</span>
    </span>
  );
}

/** The energy in the top bar: a bolt and all the energy that the user can spend. A user with no model sees "Add a model" in its place. */
export function EnergyLink({ energy }: { energy: EnergyView }) {
  if (energy.model === null) {
    return (
      <Link href="/settings/models" className="flex min-h-11 items-center px-1.5 font-semibold whitespace-nowrap no-underline">
        Add a model
      </Link>
    );
  }
  const text = `${energyLabel(energy)} ${energy.balance} / ${energy.dailyEnergy}.${paidText(energy)} Refills at ${refillTimeText(energy.nextRefillAt)}.`;
  return (
    <Link
      href="/settings/models"
      aria-label={text}
      title={text}
      className="flex min-h-11 items-center gap-1.5 px-1.5 font-semibold text-text no-underline [&>svg]:text-accent"
    >
      <BoltIcon />
      {totalEnergy(energy)}
    </Link>
  );
}
