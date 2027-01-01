# 0006: The starter characters belong to a system account

- Date: 2026-12-01
- Status: Accepted

## Context

Discover had few characters. We want original starter characters in production, half women and half men. The first set
had 24 fantasy characters in one art style. The second set adds 54 characters, because one theme is too narrow. The app has
no admin import, and a migration cannot make the account rows that the sign-in code owns.

## Decision

- The command `node dist/scripts/seed-starter-characters.js [--dry-run]` adds the starter characters.
  The text of the characters is in `apps/api/src/characters/starter-characters-*.ts`.
- The creator is a system account with the handle `wanderer`. `AuthService.ensureSystemUser()` makes it.
  Its Google sub starts with `system:`, and its email ends with `.invalid`, so nobody can sign in as it.
- The key is the creator and the title. A second run adds no character and keeps each edit of an admin.
  The one exception is an avatar that is missing.
- Each character has one or two tags, and each one is an adult. The first 24 have the tag `fantasy`.
  The other 54 cover each tag of the app.
- Each character has an avatar in `apps/api/starter-avatars/<slug>.webp`. The command stores it with
  `FilesService.saveAvatar()`, the same path as an upload. When a character has no avatar, a re-run adds it.
  A missing image file is skipped, and the character is still added. `manifest.json` in that folder holds
  the prompt of each image, so an image can be made again in its style.
- The first set is painted. The second set has 18 anime pictures, 18 photo-realistic pictures, and two pictures
  in each of nine other styles. A photo-realistic picture shows a person who does not exist.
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
