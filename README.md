# Sept Lettres Magiques

A daily word-wheel game inspired by the Guardian's Wordwheel, with basic French, English, and German support. Find as many words as possible using the center letter and the surrounding tiles. A new puzzle is generated each day, and one nine-letter super word uses every tile.

## Development

Requires Node.js 22.12+ and [Bun](https://bun.sh).

```sh
bun install
bun run dev
```

## Checks

```sh
bun run lint
bun run test
bun run build
```

## Basic version notes

- Language-specific dictionaries and daily puzzles are included for French, English, and German.
- The daily score panel is a **local browser preview**. Shared multi-player leaderboard storage is not configured yet; a ready-to-apply Postgres schema is in `db/schema.sql`.
- Definitions use an attributed Wiktionary fallback. Licensed Larousse, Duden, and Oxford integrations are still pending.
- See `THIRD_PARTY_NOTICES.md` for word-list and definition-data attribution.

## Deployment

The project is configured for Vercel with the `vercel` nitro preset in `vite.config.ts`.
