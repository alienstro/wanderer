"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { FreeModelView } from "@wanderer/shared";
import { useId, useState } from "react";
import { ENERGY_KEY, EnergyMeter, useEnergy } from "@/features/energy";
import { apiFetch } from "@/lib/api";

/**
 * The Model part of Settings: one row for each model that the admin turned on, and the energy.
 * A pick makes that model write the next reply. The rows are real radio buttons, so the arrow keys move between them.
 */
export function ModelList() {
  const name = useId();
  const queryClient = useQueryClient();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const free = useQuery({ queryKey: ["free-models"], queryFn: () => apiFetch<FreeModelView[]>("/free-models") });
  const energy = useEnergy();

  const rows = free.data ?? [];

  async function pick(row: FreeModelView) {
    setBusy(true);
    setError(false);
    try {
      await apiFetch(`/free-models/${encodeURIComponent(row.id)}/activate`, { method: "POST" });
      // The energy and the list show the new model.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["free-models"] }),
        queryClient.invalidateQueries({ queryKey: ENERGY_KEY }),
      ]);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-4">
      {rows.length > 0 && (
        <div role="radiogroup" aria-label="Model" className="overflow-hidden rounded-xl bg-surface">
          {rows.map((row) => (
            <label
              key={row.id}
              className={`flex min-h-16 cursor-pointer items-center gap-4 border-b border-line px-5 py-2.5 last:border-b-0 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-focus max-[760px]:px-4 ${row.isActive ? "bg-(--color-current)" : "hover:bg-surface-2"}`}
            >
              <input
                type="radio"
                name={name}
                checked={row.isActive}
                disabled={busy}
                onChange={() => void pick(row)}
                className="size-5 flex-none accent-accent"
              />
              <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4">
                <span className="text-[17px] font-bold [overflow-wrap:anywhere]">{row.displayName}</span>
                <span className="font-semibold text-soft max-[760px]:text-[15px]">{row.energyPrice} energy for each reply</span>
              </span>
            </label>
          ))}
        </div>
      )}
      {free.data && rows.length === 0 && (
        <p className="m-0 text-soft">No model is available now. Try again later.</p>
      )}
      {free.isError && <p className="m-0 text-error">The models did not load. Reload the page.</p>}
      {error && (
        <p role="alert" className="m-0 text-error">
          The model did not change. Try again.
        </p>
      )}
      {energy.data && (
        <div className="max-w-[420px]">
          <EnergyMeter energy={energy.data} />
        </div>
      )}
    </div>
  );
}
