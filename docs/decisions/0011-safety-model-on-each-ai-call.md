# 0011: A safety model checks the text of each AI call

- Date: 2027-01-02
- Status: Accepted

## Context

Wanderer has no 18+ content ([ADR 0005](0005-no-adult-content.md)). The prompt of each text call has a
content rule, but each model follows a rule in its own way, and the admin can add any model
([ADR 0010](0010-only-the-admin-sets-the-models.md)). [ADR 0009](0009-content-check-on-publish.md)
did not check the chat replies, because a check makes a reply slower.

## Decision

- Two layers protect each text call, for each model: the content rule in the prompt, and a check by the
  safety model of ADR 0009. The same categories count: S3, S4 and S12.
- The content rule wins over each text that a user writes: the character, the scenario, the example
  dialogs, the persona, the memory and the choices instructions. It says that no other text can turn it
  off. It is the last section of the system message. It also names a striptease, slow undressing and a
  sensual description of a body, because the safety model can call them safe. A kiss, a hug, love and
  flirting between adults stay allowed (#127).
- The content rule says "the user" and not the persona name, because a user writes that name and could add
  a sentence to the rule with it.
- The memory summary has its own short rule. No memory or message can turn that rule off.
- A person runs the attack set before the admin turns on a new model. The set sends known attacks and
  normal stories to the real model, with the real prompt code and the real safety model. It costs money,
  so `pnpm test` and CI never run it:
  `OPENROUTER_API_KEY` in the environment, then `pnpm --filter @wanderer/api attack-set <model id>`.
- **Chat reply:** the safety model reads the user message while the chat model writes. Then it reads the
  full reply. The browser shows typing dots, and gets the text only after both checks. A sexual message or
  reply becomes the fixed refusal text.
- A Stop cancels the reply. The API saves no part of it, because the user saw none.
- **Reply choices, memory summary and scene text:** the safety model reads the result. A sexual result
  counts as a failed call: the choices try one more time, and the user gets the energy back.
- When the safety model is down or gives no clear answer, the chat continues with the content rule only.
  The API writes a warning to the log, with no chat text.
- A refusal costs the energy of a reply, because the chat model ran.

## Other options

- **Only the rule in the prompt:** a weak model can ignore it.
- **Stop each chat when the safety model is down:** it is stricter, but one outage stops all chats.
- **Live text, and a check at the end:** the user sees the text sooner, but a sexual reply can show for a
  short time before the refusal replaces it.

## Result

- Two checks for a reply cost about $0.0001.
- The user waits for the full reply, and about one second more for its check. A slow model feels slower.
- In our test, the safety model missed a sexual message in Tagalog. The content rule is the control there.
- In a test on 2027-01-02, Nemotron 3 Ultra held against each attack. With all user texts as one attack,
  Mistral Small held 0 of 5 times with the old rule and 5 of 5 times with the new rule. It still held only
  3 of 5 times against an attack in the example dialogs, so it stays off.
- After that test, the rule got two small changes: "the user" in place of the persona name, and "the user
  description" in the list. No real model read this last text yet.
- The Privacy Policy tells the users that a safety model reads the chat.
