import type { CharacterCard as Card } from "@wanderer/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { Lineup } from "@/components/ui/lineup";
import { PublicHeader } from "@/components/ui/public-header";
import { CharacterCard } from "@/features/characters";
import { CONTACT_EMAIL, OPERATOR_NAME } from "@/features/legal";
import { portraitSrcs } from "@/lib/popular-characters";
import { FAQ, LANDING_DEFINITION, LANDING_HEADLINE, STEPS } from "./landing-content";
import { SessionRedirect } from "./session-redirect";

/** The number of cards under "Popular on Wanderer". The next characters stand on the stage. */
const CARDS = 5;

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6">
      <h2 id={id} className="m-0 text-center font-display text-[44px] leading-none font-extrabold max-[760px]:text-[36px]">
        {title}
      </h2>
      {children}
    </section>
  );
}

const BOXES = "m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-4 p-0";

/** The landing page: the characters on the stage, how it works, the popular characters, the questions and the footer. */
export function LandingView({ characters }: { characters: Card[] }) {
  const portraits = portraitSrcs(characters.length > CARDS ? characters.slice(CARDS) : characters);
  return (
    <div className="min-h-dvh">
      <SessionRedirect />
      <PublicHeader />
      <main className="flex flex-col gap-[72px]">
        <section aria-labelledby="hero-title" className="stage stage-empty px-5 pb-14">
          <Lineup srcs={portraits} />
          <div className={`flex flex-col items-center gap-4.5 text-center ${portraits.length > 0 ? "pt-[372px] max-[760px]:pt-[236px]" : "pt-28"}`}>
            <h1 id="hero-title" className="page-title max-w-[820px] text-[clamp(44px,6vw,76px)] leading-[0.95] text-balance">
              {LANDING_HEADLINE}
            </h1>
            <p className="m-0 max-w-[560px] text-[19px] text-balance text-soft">{LANDING_DEFINITION}</p>
            <div className="mt-1.5 flex flex-wrap justify-center gap-2.5">
              <Link href="/login" className="pill pill-accent min-h-[50px] px-6 text-[17px]">
                Log in with Google
              </Link>
              <Link href="/discover" className="pill pill-soft min-h-[50px] px-6 text-[17px]">
                Browse characters
              </Link>
            </div>
          </div>
        </section>

        <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-[72px] px-10 max-[760px]:px-4">
          <Part id="how-title" title="How it works">
            <ol className={BOXES}>
              {STEPS.map((step) => (
                <li key={step.title} className="flex flex-col gap-3 panel p-6">
                  <h3 className="m-0 font-display text-[30px] leading-none font-extrabold">{step.title}</h3>
                  <p className="m-0 text-[17px] text-soft">{step.body}</p>
                </li>
              ))}
            </ol>
          </Part>

          {characters.length > 0 && (
            <Part id="popular-title" title="Popular on Wanderer">
              <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-4 gap-y-8 p-0 max-[760px]:grid-cols-2 max-[760px]:gap-x-3">
                {characters.slice(0, CARDS).map((card) => (
                  <li key={card.id} className="flex">
                    <CharacterCard card={card} />
                  </li>
                ))}
              </ul>
            </Part>
          )}

          <Part id="faq-title" title="Questions">
            <ul className={BOXES}>
              {FAQ.map((item) => (
                <li key={item.question} className="flex flex-col gap-2 panel p-6">
                  <h3 className="m-0 text-[19px] font-bold">{item.question}</h3>
                  <p className="m-0 text-soft">{item.answer}</p>
                </li>
              ))}
            </ul>
          </Part>
        </div>
      </main>

      <footer className="mx-auto mt-16 flex w-full max-w-[1240px] flex-wrap justify-between gap-x-6 gap-y-3 px-10 pb-12 text-[15px] text-muted max-[760px]:px-4">
        <span>
          For users 18 or older. Every character is an AI. {OPERATOR_NAME} runs Wanderer.
        </span>
        <nav aria-label="Legal and contact" className="flex flex-wrap gap-x-5 gap-y-2 [&_a]:text-soft">
          <Link href="/terms">Terms of Service</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
        </nav>
      </footer>
    </div>
  );
}
