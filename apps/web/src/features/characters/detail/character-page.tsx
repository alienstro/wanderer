"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { CharacterDetail } from "@wanderer/shared";
import Link from "next/link";
import { useState } from "react";
import { ReportButton } from "@/features/reports";
import { apiFetch } from "@/lib/api";
import { useMe } from "@/lib/query-provider";
import { CharacterView } from "./character-view";
import { OwnerPanel } from "./owner-panel";
import { characterQueryKey } from "./query-key";

export type CharacterError = "not_found";

/**
 * The server gives the visitor version in `initial`, or the visitor error. A logged-in user gets the character
 * again with the session, because the owner sees a private character.
 */
export function CharacterPage({
  id,
  initial,
  initialError,
}: {
  id: string;
  initial: CharacterDetail | null;
  initialError: CharacterError | null;
}) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const { data: me, isPending: mePending } = useMe();
  const viewer = me?.id ?? null;
  const queryKey = characterQueryKey(id, viewer);
  const query = useQuery({
    queryKey,
    queryFn: () => apiFetch<CharacterDetail>(`/characters/${encodeURIComponent(id)}`),
    enabled: viewer !== null,
  });

  if (mePending) {
    return initial ? <CharacterView detail={initial} /> : null;
  }

  const detail = viewer ? (query.data ?? (query.isPending ? initial : null)) : initial;
  const error = viewer ? (query.isError ? "not_found" : null) : initialError;

  if (detail) {
    return (
      <CharacterView
        detail={detail}
        aside={!detail.isOwner && viewer && <ReportButton characterId={detail.id} className="pill pill-ghost" />}
        actions={
          detail.isOwner && (
            <>
              <Link href={`/characters/${detail.id}/edit`} className="pill pill-soft min-h-12">
                Edit
              </Link>
              <button type="button" className="pill pill-danger min-h-12" onClick={() => setConfirming(true)}>
                Delete
              </button>
            </>
          )
        }
      >
        {detail.isOwner && (
          <OwnerPanel
            detail={detail}
            confirming={confirming}
            onSaved={(saved) => queryClient.setQueryData(queryKey, saved)}
            onCancelDelete={() => setConfirming(false)}
          />
        )}
      </CharacterView>
    );
  }
  if (error === "not_found") {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-32 text-center">
        <h1 className="page-title">Not found</h1>
        <p className="m-0 text-soft">This character does not exist or is private.</p>
        <Link href="/discover" className="pill pill-accent mt-2">
          Go to Discover
        </Link>
      </div>
    );
  }
  return null;
}
