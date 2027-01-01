import { OnboardingView } from "@/features/auth";
import { popularCharacters, portraitSrcs } from "@/lib/popular-characters";

// The build has no API, so the page asks for the portraits on each request.
export const dynamic = "force-dynamic";

/** The handle step after the first login. The screen is in features/auth. */
export default async function OnboardingPage() {
  return <OnboardingView portraits={portraitSrcs(await popularCharacters(4))} />;
}
