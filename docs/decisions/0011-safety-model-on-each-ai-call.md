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
- **Chat reply:** the safety model reads the user message while the chat model starts. The browser gets no
  text before the verdict. Then the safety model reads the full reply before the API saves it. A
  sexual message or reply becomes the fixed refusal text.
- **Reply choices, memory summary and scene text:** the safety model reads the result. A sexual result
  counts as a failed call: the choices try one more time, and the user gets the energy back.
- When the safety model is down or gives no clear answer, the chat continues with the content rule only.
  The API writes a warning to the log, with no chat text.
- A refusal costs the energy of a reply, because the chat model ran.

## Other options

- **Only the rule in the prompt:** a weak model can ignore it.
- **Stop each chat when the safety model is down:** it is stricter, but one outage stops all chats.
- **Hold the full reply until its check ends:** the user sees no live text. Now a sexual reply to a normal
  message can show for a short time before the refusal replaces it.

## Result

- Two checks for a reply cost about $0.0001. The check of the user message adds time only when it is slower
  than the first text of the reply. The check of the reply adds about one second before the reply is done.
- In our test, the safety model missed a sexual message in Tagalog. The content rule is the control there.
- The Privacy Policy tells the users that a safety model reads the chat.
