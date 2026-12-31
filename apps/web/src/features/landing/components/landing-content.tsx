// The text of the landing page. landing-view.tsx renders it.

export const LANDING_HEADLINE = "Every character has already spoken first";
export const LANDING_DEFINITION =
  "Wanderer is a text-only roleplay app. Pick a character, answer them, and write the story together.";

export const STEPS = [
  { title: "Pick or make a character", body: "Find a character on Discover, or write your own in a few minutes." },
  { title: "Connect a model", body: "Use a free model, or add your own model with its address and your key." },
  { title: "Chat, and pick a reply", body: "Write each message yourself, or click one of the three reply choices." },
];

export const FAQ = [
  {
    question: "What is Wanderer?",
    answer:
      "A text-only roleplay app. You chat with characters that other people made, or with characters that you make. An AI model writes the replies.",
  },
  {
    question: "How much does it cost?",
    answer: "Wanderer is free. If you add your own model, its service can charge you for the replies.",
  },
  {
    question: "Which models work?",
    answer:
      "Each model behind an OpenAI-compatible chat API works, for example from OpenRouter or DeepSeek. The address must start with https://.",
  },
  {
    question: "Where does my API key stay?",
    answer: "On the Wanderer server, encrypted. The server uses it only to send your chats to your model. The browser never gets the full key back.",
  },
  {
    question: "Can a story have sexual content?",
    answer: "No. Wanderer is safe for work, and you can report a character or a comment that breaks this rule.",
  },
  {
    question: "Who can use it?",
    answer: "You must be 18 or older. You confirm your age when you log in.",
  },
];
