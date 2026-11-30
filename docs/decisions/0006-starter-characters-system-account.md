# 0006: The starter characters belong to a system account

- Date: 2026-12-01
- Status: Accepted

## Context

Discover had few characters. We want 24 original fantasy starter characters in production, 12 women and 12 men. The app has
no admin import, and a migration cannot make the account rows that the sign-in code owns.

## Decision

- The command `node dist/scripts/seed-starter-characters.js [--dry-run]` adds the starter characters.
  The text of the characters is in `apps/api/src/characters/starter-characters-*.ts`.
- The creator is a system account with the handle `wanderer`. `AuthService.ensureSystemUser()` makes it.
  Its Google sub starts with `system:`, and its email ends with `.invalid`, so nobody can sign in as it.
- The key is the creator and the title. A second run adds no character and keeps each edit of an admin.
  The one exception is an avatar that is missing.
- Each character has the tag `fantasy`, and some have one more tag. Each one is an adult.
- Each character has a painted avatar in `apps/api/starter-avatars/<slug>.webp`. The command stores it with
  `FilesService.saveAvatar()`, the same path as an upload. When a character has no avatar, a re-run adds it.
  A missing image file is skipped, and the character is still added. `manifest.json` in that folder holds
  the prompt of each image, so the set can be made again in one art style.
- The chat count starts at 0.
- Each character follows ADR 0005: safe for work, and original, with no franchise and no real person.

## Other options

- **Use the account of the owner as creator:** it ties the content to one person, and the creator
  must sign in first.
- **A SQL migration:** it cannot make the account in the way that `auth` does, and it runs on each
  environment, also on a test database.
- **Copy characters from chub.ai:** the site refuses automated access, and the licence of each card is unclear.

## Result

- The command runs one time in production, and it is safe to run again.
- To remove the characters, delete the user `wanderer`. The cascade deletes the characters.
