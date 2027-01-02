import { TERMS_VERSION } from "@wanderer/shared";
import type { Metadata } from "next";
import { CONTACT_EMAIL, LegalList, LegalPage, type LegalSection, OPERATOR_NAME } from "@/features/legal";

export const metadata: Metadata = { title: "Privacy Policy · Wanderer" };

const contactLink = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

const sections: LegalSection[] = [
  {
    id: "responsible",
    title: "Who is responsible",
    body: (
      <p>
        {OPERATOR_NAME} runs Wanderer and is responsible for your data. Send questions and requests about your data to{" "}
        {contactLink}.
      </p>
    ),
  },
  {
    id: "stored",
    title: "What Wanderer stores",
    body: (
      <LegalList
        items={[
          "From your Google account: your name, your email address, the link to your profile picture, and the ID that Google gives your account.",
          "Your handle and your settings, such as Reply choices on or off.",
          "Your characters, the avatar images that you upload, your chats, and your reports.",
          "Your personas: the name and the description of each one.",
          "The memory of each chat, and the scene images that you make.",
          "Your comments and your likes.",
          "Your energy: the balance, and each change of it.",
          "A log of your logins and of errors, such as a reply that failed. It holds no chat text.",
          "Your purchases: the plan, the energy of each payment, and the IDs that Dodo Payments gives to you and your payments. Wanderer does not store your card.",
          "The version of these terms that you accepted, and the time.",
          "Your sessions: a hash of each login token, and the time of your last visit.",
        ]}
      />
    ),
  },
  {
    id: "why",
    title: "Why Wanderer uses it",
    body: (
      <>
        <p>
          Wanderer uses your data to log you in, to show your characters and chats, and to send your messages to the
          AI model. It also uses your data to keep the service safe, with rate limits, reports, and bans.
        </p>
        <p>Wanderer does not sell your data, and does not use it for ads.</p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and IP addresses",
    body: (
      <>
        <p>
          Wanderer uses one cookie, which keeps you logged in for up to 30 days. The app cannot work without it.
          Wanderer uses no analytics, no ad cookies, and no trackers.
        </p>
        <p>
          The server reads your IP address to limit how many requests one person can send. It keeps the address only in
          memory, not in the database.
        </p>
      </>
    ),
  },
  {
    id: "public",
    title: "What other people see",
    body: (
      <p>
        Other people see your handle, your public characters, and your comments. They see how many likes a character has,
        but not who likes it. They do not see your name, your email address, your personas, your chats, or your scene
        images. The admin can see account data and reports, to moderate Wanderer.
      </p>
    ),
  },
  {
    id: "sharing",
    title: "Services that get your data",
    body: (
      <>
        <LegalList
          items={[
            "OpenRouter: for each reply, reply choice, memory summary, and scene image, Wanderer sends the character, the chat history, the memory of the chat, and your persona to OpenRouter. If the chat has no persona, Wanderer sends your Google name. OpenRouter sends this data to the company of the AI model. The privacy policies of OpenRouter and of that company then apply.",
            "OpenRouter, for safety: a safety model on OpenRouter checks for sexual content. Wanderer sends it your chat messages and the text that the AI writes, and the text and the picture of each character that you make public.",
            "RunPod: when you make a scene image, Wanderer sends the text prompt of the scene to RunPod.",
            "Dodo Payments: when you buy energy, Wanderer sends your name and your email address to Dodo Payments, which takes the payment and keeps the tax records. The privacy policy of Dodo Payments then applies.",
            "Google: Google handles your login.",
            "Cloudflare: all traffic to Wanderer goes through Cloudflare, and Cloudflare R2 keeps the daily backups.",
          ]}
        />
        <p>
          Wanderer gives data to the authorities only when the law requires it, or when it is necessary to protect the
          life of a person.
        </p>
      </>
    ),
  },
  {
    id: "safety",
    title: "Safety and emergencies",
    body: (
      <p>
        No person watches your chats, so Wanderer cannot know when you are in danger, and does not call emergency services
        for you. If you think about suicide or self-harm, call your local emergency number or a crisis line now. The
        Terms of Service list some numbers.
      </p>
    ),
  },
  {
    id: "retention",
    title: "How long Wanderer keeps it",
    body: (
      <p>
        Wanderer keeps your data until you delete it or delete your account. When you delete a comment, nobody sees it on
        the character page, but its text stays in the database until you delete your account or the character is
        deleted. A login ends after 30 days without a visit. The log of logins and errors stays for 90 days. The daily
        backups keep a copy for up to 14 days.
      </p>
    ),
  },
  {
    id: "deletion",
    title: "Deletion",
    body: (
      <p>
        You can delete your account in Settings. Wanderer then removes your account, your characters, your personas, your
        chats, your comments, your likes, your uploads, and your scene images at once, and from the backups within 14
        days. Your reports and the log stay for the admin, without your name or your account.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <p>
        You can ask for a copy of your data, ask to correct it, or ask to delete it. Send an email to {contactLink} from
        the address of your account. You get an answer within 30 days.
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        Wanderer uses HTTPS, and stores only a hash of each login token. No system is
        fully safe, so do not put secrets in your characters or chats.
      </p>
    ),
  },
  {
    id: "age",
    title: "Age",
    body: (
      <p>
        Wanderer is only for people who are 18 or older. If you think that a person younger than 18 has an account, send
        an email to {contactLink}. The admin then deletes the account.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        When this policy changes, the date at the top of this page changes. At your next login, you accept the new
        policy.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      current="/privacy"
      lead="This page tells you what Wanderer stores about you, who sees it, and how you remove it."
      updated={TERMS_VERSION}
      sections={sections}
    />
  );
}
