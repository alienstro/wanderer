# Decisions (ADRs)

Each file records one architecture decision: the context, the decision, and the result.
A decision stays true until a new ADR replaces it.

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-modular-monolith.md) | One API app and one web app, split into feature modules | Accepted |
| [0002](0002-api-keys-encrypted-at-rest.md) | The saved API keys are encrypted at rest | Replaced by 0010 |
| [0003](0003-secrets-in-env.md) | The server secrets are in the env, not in the database | Accepted |
| [0004](0004-energy-in-hundredths.md) | Energy is stored as whole hundredths | Accepted |
| [0005](0005-no-adult-content.md) | Wanderer has no 18+ content | Accepted |
| [0006](0006-starter-characters-system-account.md) | The starter characters belong to a system account | Accepted |
| [0007](0007-the-stage-look.md) | Wanderer has the look named "The stage" | Accepted |
| [0008](0008-dodo-payments-billing.md) | Dodo Payments sells energy, and the API reads its state at each webhook | Accepted |
| [0009](0009-content-check-on-publish.md) | A safety model checks each character before it goes public | Accepted |
| [0010](0010-only-the-admin-sets-the-models.md) | Only the admin sets the AI models | Accepted |
| [0011](0011-safety-model-on-each-ai-call.md) | A safety model checks the text of each AI call | Accepted |

## Add an ADR

1. Copy the last ADR, and give it the next number.
2. Write the context, the decision, the other options, and the result. Keep it short.
3. Add a row to the table above.
4. If the new ADR replaces an old one, set the status of the old one to "Replaced by NNNN".
