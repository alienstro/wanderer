"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { FreeModelView, ProxyView } from "@wanderer/shared";
import Link from "next/link";
import { useId, useState } from "react";
import { ENERGY_KEY, EnergyMeter, useEnergy } from "@/features/energy";
import { apiFetch } from "@/lib/api";

interface Row {
  id: string;
  name: string;
  hint: string;
  side: string;
  active: boolean;
  /** The API path that makes this model the active one. */
  activatePath: string;
}

/**
 * The Model part of Settings: one row for each own model and each free model, the energy, and a link to the models page.
 * A pick makes that model write the next reply. The rows are real radio buttons, so the arrow keys move between them.
 */
export function ModelList() {
  const name = useId();
  const queryClient = useQueryClient();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const free = useQuery({ queryKey: ["free-models"], queryFn: () => apiFetch<FreeModelView[]>("/free-models") });
  const energy = useEnergy();
  const own = useQuery({ queryKey: ["proxies"], queryFn: () => apiFetch<ProxyView[]>("/proxies") });

  const rows: Row[] = [
    ...(own.data ?? []).map((proxy) => ({
      id: `proxy-${proxy.id}`,
      name: proxy.name,
      hint: proxy.model,
      side: `Key ends in ${proxy.savedKey.keyLast4}`,
      active: proxy.isActive,
      activatePath: `/proxies/${encodeURIComponent(proxy.id)}/activate`,
    })),
    ...(free.data ?? []).map((model) => ({
      id: `free-${model.id}`,
      name: model.displayName,
      hint: "Free model. No API key needed.",
      side: `${model.energyPrice} energy for each reply`,
      // An own active model writes the replies, so no free model is active then.
      active: model.isActive && !(own.data ?? []).some((proxy) => proxy.isActive),
      activatePath: `/free-models/${encodeURIComponent(model.id)}/activate`,
    })),
  ];

  async function pick(row: Row) {
    setBusy(true);
    setError(false);
    try {
      await apiFetch(row.activatePath, { method: "POST" });
      // The energy and both lists show the new model.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["free-models"] }),
        queryClient.invalidateQueries({ queryKey: ["proxies"] }),
        queryClient.invalidateQueries({ queryKey: ["me"] }),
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
              className={`flex min-h-16 cursor-pointer items-center gap-4 border-b border-line px-5 py-2.5 last:border-b-0 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-focus max-[760px]:px-4 ${row.active ? "bg-(--color-current)" : "hover:bg-surface-2"}`}
            >
              <input
                type="radio"
                name={name}
                checked={row.active}
                disabled={busy}
                onChange={() => void pick(row)}
                className="size-5 flex-none accent-accent"
              />
              <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4">
                <span className="flex min-w-0 flex-col">
                  <span className="text-[17px] font-bold">{row.name}</span>
                  <span className="text-[15px] [overflow-wrap:anywhere] text-muted">{row.hint}</span>
                </span>
                <span className="font-semibold text-soft max-[760px]:text-[15px]">{row.side}</span>
              </span>
            </label>
          ))}
        </div>
      )}
      {free.data && own.data && rows.length === 0 && (
        <p className="m-0 text-soft">No model can write your replies yet. Add your own model to start a chat.</p>
      )}
      {(free.isError || own.isError) && <p className="m-0 text-error">Some models did not load. Reload the page.</p>}
      {error && (
        <p role="alert" className="m-0 text-error">
          The model did not change. Try again.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        {energy.data && (
          <div className="max-w-[420px] flex-[1_1_280px]">
            <EnergyMeter energy={energy.data} />
          </div>
        )}
        <Link href="/settings/models" className="pill pill-soft">
          {own.data?.length ? "Manage your models" : "Add your own model"}
        </Link>
      </div>
    </div>
  );
}
