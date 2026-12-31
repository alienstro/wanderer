"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { CharacterForm } from "@/features/characters/form/character-form";
import { useRequireLogin } from "@/lib/use-require-login";

export function CreateCharacterView() {
  const me = useRequireLogin();
  const router = useRouter();
  const queryClient = useQueryClient();

  if (!me) {
    return null;
  }
  return (
    <CharacterForm
      heading="Create a character"
      onSaved={(detail) => {
        void queryClient.invalidateQueries({ queryKey: ["characters"] });
        router.push(`/characters/${detail.id}`);
      }}
    />
  );
}
