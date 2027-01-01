"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiKeyView, ProxyView } from "@wanderer/shared";
import { useState } from "react";
import { RowSection } from "@/components/ui/row-section";
import { apiFetch } from "@/lib/api";
import { useRequireLogin } from "@/lib/use-require-login";
import { ApiKeysSection } from "./api-keys-section";
import { ProxyForm } from "./proxy-form";
import { ProxyList } from "./proxy-list";

/** The models settings: the saved API keys, the user's OpenAI-compatible proxies, and the active proxy. */
export function ModelsView() {
  const me = useRequireLogin();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<ProxyView | "new" | null>(null);
  const list = useQuery({
    queryKey: ["proxies"],
    queryFn: () => apiFetch<ProxyView[]>("/proxies"),
    enabled: me !== undefined,
  });
  const apiKeys = useQuery({
    queryKey: ["api-keys"],
    queryFn: () => apiFetch<ApiKeyView[]>("/api-keys"),
    enabled: me !== undefined,
  });

  // A change applies at once: the keys, the models, and the active model load again.
  // A key change also changes the models, which show the key name, and a model change changes the key counts.
  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    void queryClient.invalidateQueries({ queryKey: ["proxies"] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
  }

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-12 px-10 pt-8 pb-16 max-[760px]:px-4">
      <div className="flex flex-col items-center gap-2.5 text-center max-[900px]:items-start max-[900px]:text-left">
        <h1 className="page-title">Models</h1>
        <p className="m-0 max-w-[520px] text-[17px] text-soft">
          Save an API key one time, then add a model that uses it. Wanderer keeps each key encrypted and never shows it again.
        </p>
      </div>
      <RowSection title="Your models" hint="The active model writes the next reply.">
        {list.isError && <p className="m-0 text-error">Your models did not load. Reload the page.</p>}
        {list.data && list.data.length > 0 && <ProxyList proxies={list.data} onEdit={setEditing} onChanged={refresh} />}
        {list.data && list.data.length === 0 && editing === null && (
          <div className="flex w-full flex-col gap-1.5 panel p-6">
            <p className="m-0 text-[19px] font-semibold">You have no models yet.</p>
            <p className="m-0 text-soft">Add a model from any service that works like OpenAI. It costs no energy for replies.</p>
          </div>
        )}
        {editing === null && (
          <button type="button" className="pill pill-accent" onClick={() => setEditing("new")}>
            Add a model
          </button>
        )}
        {editing !== null && apiKeys.data && (
          <ProxyForm
            key={editing === "new" ? "new" : editing.id}
            apiKeys={apiKeys.data}
            initial={editing === "new" ? undefined : editing}
            onKeyAdded={refresh}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              refresh();
            }}
          />
        )}
      </RowSection>
      {apiKeys.isError && <p className="m-0 text-error">Your API keys did not load. Reload the page.</p>}
      {apiKeys.data && <ApiKeysSection apiKeys={apiKeys.data} onChanged={refresh} />}
    </div>
  );
}
