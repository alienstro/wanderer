import type { Metadata } from "next";
import { StagePage } from "@/components/ui/stage-page";
import { type LoginError, LoginForm } from "@/features/auth";
import { popularCharacters, portraitSrcs } from "@/lib/popular-characters";

export const metadata: Metadata = { title: "Log in · Wanderer" };

const LOGIN_ERRORS: readonly LoginError[] = ["terms", "cancelled", "banned", "email", "account"];

function toLoginError(value: string | string[] | undefined): LoginError | undefined {
  return LOGIN_ERRORS.find((error) => error === value);
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { error } = await searchParams;
  return (
    <StagePage
      title="They are waiting for your answer"
      subtitle="Log in to Wanderer to talk with characters and make your own."
      portraits={portraitSrcs(await popularCharacters(4))}
    >
      <LoginForm error={toLoginError(error)} />
    </StagePage>
  );
}
