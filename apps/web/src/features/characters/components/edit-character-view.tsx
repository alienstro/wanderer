"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { CharacterDetail } from "@wanderer/shared";
import { useParams, useRouter } from "next/navigation";
import { CharacterForm } from "@/features/characters/form/character-form";
import { apiFetch } from "@/lib/api";
import { nameAndRole } from "@/lib/format";
import { useRequireLogin } from "@/lib/use-require-login";

export function EditCharacterView() {
  const { id } = useParams<{ id: string }>();
  const me = useRequireLogin();
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["character", id, me?.id ?? null],
    queryFn: () => apiFetch<CharacterDetail>(`/characters/${encodeURIComponent(id)}`),
    enabled: me !== undefined,
  });

  if (!me || query.isPending) {
    return null;
  }
  if (!query.data?.isOwner) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-24 text-center">
        <h1 className="page-title">Not found</h1>
        <p className="m-0 text-lg text-soft">This character does not exist or is not yours.</p>
      </div>
    );
  }
  return (
    <CharacterForm
      heading={`Edit ${nameAndRole(query.data.title).name}`}
      key={query.data.id}
      initial={query.data}
      onSaved={(detail) => {
        queryClient.setQueryData(["character", id, me.id], detail);
        void queryClient.invalidateQueries({ queryKey: ["characters"] });
        router.push(`/characters/${detail.id}`);
      }}
    />
  );
}
