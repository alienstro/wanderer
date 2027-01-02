# 0009: A safety model checks each character before it goes public

- Date: 2027-01-01
- Status: Accepted

**Note (2027-01-02):** The chat also gets a check now ([ADR 0011](0011-safety-model-on-each-ai-call.md)).

## Context

Wanderer has no 18+ content ([ADR 0005](0005-no-adult-content.md)), and its payment provider does not
permit NSFW chatbots. The chat prompt and the image model have a rule or a checker. A public character
had no check: a user could publish sexual text or a sexual picture, and it stayed on Discover until a
person reported it.

## Decision

- The API sends the text and the picture of a character to `meta-llama/llama-guard-4-12b` on OpenRouter
  before it saves a public, published character. An edit of a public character gets the same check.
- The API refuses the categories S3, S4 and S12: sexual crimes, child sexual exploitation and sexual
  content. Romance and fantasy violence stay permitted.
- When the model gives no clear answer, the character does not go public. The user can save a draft.
- A draft and a private character get no check, because only the creator sees them.
- With no `OPENROUTER_API_KEY`, the check is off. Only a local setup has no key.

## Other options

- **A list of bad words:** it blocks normal words, and a user can write around it.
- **The OpenAI moderation API:** it needs a new company, a new key and a new privacy text.
- **Publish first and wait for reports:** a reviewer or a user can see the content before we do.
- **A check of each chat reply:** a chat is private, and a check makes each reply slower. The free model
  refused the sexual requests in our test. Since
  [ADR 0010](0010-only-the-admin-sets-the-models.md), each chat uses a model of the admin.

## Result

- One check costs about $0.0002 and takes some seconds, only at publish or at an edit.
- When OpenRouter is down, nobody can publish a public character.
- The model can make mistakes. The Report button and the admin stay the second control.
