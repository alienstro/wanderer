# 0007: Wanderer has the look named "The stage"

- Date: 2026-12-31
- Status: Accepted

## Context

The app had a black ground, a blue accent, a sidebar and small cards. The character portraits are the
best part of the app, but the layout gave them little space. The user asked for a completely new UI and
approved a canvas with each screen and each edge case.

## Decision

- **Ground:** the page has the dark teal of the portrait backdrops (`#12191a`), so a portrait has no
  visible edge.
- **Accent:** amber (`#f2b661`) marks the main action of a screen and the current choice. It replaces
  the blue accent. The text on it is dark.
- **Fonts:** Sofia Sans for text, and Sofia Sans Extra Condensed for names and titles. They replace
  Inter and Cinzel.
- **Shapes:** buttons, chips and fields have an 8 px radius. Only faces are round.
- **Opening line:** the opening line of a character is the hook of the app. The character page shows
  the first four lines of it. This replaces the rule of #29 that the page shows no opening text. The
  full openings and the arrows stay in the chat.
- **Navigation:** a top bar with the faces of the newest chats replaces the sidebar. A phone has a bar
  at the bottom.
- **Three reply choices:** the chat shows three choices in place of four. They stay on one screen with
  the last reply on a phone, and a set costs fewer tokens.
- **Tokens:** the colors and fonts are tokens in `apps/web/src/app/globals.css`. A component uses a
  token and no color code of its own.

## Other options

- **Keep the sidebar:** it takes 224 px from the portraits on each page.
- **Show the full openings on the character page:** a character can have 10 openings of 4,000
  characters, so the page gets very long (#29).
- **A light theme:** the painted portraits have a dark ground and would show as dark boxes.

## Result

- The change comes one screen at a time. Until the last screen is done, some screens have the new
  colors with the old layout.
- The sidebar and its saved state go away with the top bar.
