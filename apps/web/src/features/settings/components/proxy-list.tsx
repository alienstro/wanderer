"use client";

import type { ProxyTestResult, ProxyView } from "@wanderer/shared";
import { useState } from "react";
import { apiFetch } from "@/lib/api";

function TestResult({ result }: { result: ProxyTestResult | "running" }) {
  if (result === "running") {
    return <p role="status" className="m-0 text-soft">Testing…</p>;
  }
  return result.ok ? (
    <p role="status" className="m-0 text-soft">
      The proxy answered “{result.reply}” in {result.latencyMs} ms.
    </p>
  ) : (
    <p className="m-0 text-error">{result.message}</p>
  );
}

function ProxyRow({ proxy, onEdit, onChanged }: { proxy: ProxyView; onEdit: () => void; onChanged: () => void }) {
  const [test, setTest] = useState<ProxyTestResult | "running" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>, failText: string) {
    setError(null);
    try {
      await action();
      onChanged();
    } catch {
      setError(failText);
    }
  }

  async function runTest() {
    setTest("running");
    try {
      setTest(await apiFetch<ProxyTestResult>(`/proxies/${proxy.id}/test`, { method: "POST" }));
    } catch {
      setTest({ ok: false, error: "provider_error", message: "The test did not run. Try again." });
    }
  }

  return (
    <li className={`flex flex-col gap-2.5 border-b border-line px-5 py-3 last:border-b-0 max-[760px]:px-4 ${proxy.isActive ? "bg-(--color-current)" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="flex items-center gap-2 text-[17px] font-bold">
            {proxy.name}
            {proxy.isActive && <span className="text-base font-semibold text-accent">Active</span>}
          </span>
          <span className="[overflow-wrap:anywhere] text-muted">
            {proxy.model} · {proxy.savedKey.name} ••••{proxy.savedKey.keyLast4}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {!proxy.isActive && (
            <button
              type="button"
              className="pill pill-soft"
              onClick={() => run(() => apiFetch(`/proxies/${proxy.id}/activate`, { method: "POST" }), "The proxy did not change.")}
            >
              Use
            </button>
          )}
          <button type="button" className="text-btn" onClick={runTest}>
            Test
          </button>
          <button type="button" className="text-btn" onClick={onEdit}>
            Edit
          </button>
          <button type="button" className="text-btn text-on-danger" onClick={() => setConfirming(true)}>
            Delete
          </button>
        </div>
      </div>
      {confirming && (
        <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label={`Delete ${proxy.name}`}>
          <span>Delete {proxy.name}? You cannot undo this.</span>
          <button
            type="button"
            className="pill pill-danger"
            onClick={() => run(() => apiFetch(`/proxies/${proxy.id}`, { method: "DELETE" }), "The proxy did not delete.")}
          >
            Yes, delete
          </button>
          <button type="button" className="pill pill-ghost" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      )}
      {test && <TestResult result={test} />}
      {error && <p className="m-0 text-error">{error}</p>}
    </li>
  );
}

/** The saved proxies of the user, with Use, Test, Edit, and Delete. */
export function ProxyList({
  proxies,
  onEdit,
  onChanged,
}: {
  proxies: ProxyView[];
  onEdit: (proxy: ProxyView) => void;
  onChanged: () => void;
}) {
  return (
    <ul className="m-0 w-full list-none overflow-hidden rounded-xl bg-surface p-0">
      {proxies.map((proxy) => (
        <ProxyRow key={proxy.id} proxy={proxy} onEdit={() => onEdit(proxy)} onChanged={onChanged} />
      ))}
    </ul>
  );
}
