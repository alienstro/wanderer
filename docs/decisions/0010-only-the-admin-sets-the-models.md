# 0010: Only the admin sets the AI models

- Date: 2027-01-01
- Status: Accepted
- Replaces: [0002](0002-api-keys-encrypted-at-rest.md)

## Context

A user could add an own AI model: a URL, a model name, a custom prompt and a saved API key. The admin
also sets models in the admin page "Energy and models", and each user can chat on them with energy.
The own models made two paths for each reply. The second path had no energy price, sent chats to a
company that Wanderer does not know, and let a user write a prompt against the content rule
([ADR 0005](0005-no-adult-content.md)).

## Decision

- Only the admin adds, changes, tests and prices a model. A user picks one of the models that are on.
- Each reply, set of choices, memory draft and scene prompt costs energy. There is no free path.
- All calls go to OpenRouter with the server key. The key stays in the env ([ADR 0003](0003-secrets-in-env.md)).
- When no model is on, or the server has no key, the API answers 409 `no_model`, and the chat says so.
- The URL guard in `apps/api/src/ai/url-guard.ts` stays around each AI call.
- The removal has three steps, because the server starts the new API before it stops the old one:
  1. The first change removes the feature. The tables `proxies` and `api_keys` and the column
     `users.active_proxy_id` stay, and no code reads them.
  2. The next release removes them from the Prisma schema, so no query names the column.
  3. The release after it drops them with a migration. It deletes the saved keys for good. The owner
     approved it on 2027-01-02, with a backup first.

## Other options

- **Keep the own models for the admin only:** the admin page already does this job.
- **Save the OpenRouter key in the admin page:** ADR 0003 refuses it. A stolen admin session could
  then read or change the key.

## Result

- A user needs no key and no setup.
- Wanderer pays for each reply. The energy prices and the daily cap limit the cost.
- A user who had an own model now uses the default model of the admin.
- `KEY_ENCRYPTION_KEY` is not necessary now.
