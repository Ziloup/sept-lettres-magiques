# Project guidance

- Stack: React 19, TanStack Start/Router, Vite, Tailwind CSS 4, and Bun.
- Lovable is not part of the current workflow; edit the repository directly.
- `src/routeTree.gen.ts` is generated; do not edit it by hand.
- Preserve `.lovable/north-star/` unless the user explicitly approves deleting it.
- Dictionaries are static client-side lists: French in `public/mots.txt`, English in `public/words-en.txt`, and German in `public/words-de.txt`. See `THIRD_PARTY_NOTICES.md` for sources and licenses.
- French puzzle generation preserves the existing date seed, `RESEEDS`, and rare-letter rules in `src/lib/wordwheel.ts`. English and German use language-namespaced seeds in `src/lib/puzzles.ts`.
- Progress lives in localStorage per language, date, and puzzle. Existing French progress keys are migrated on read.
- The daily leaderboard uses the server-only `/api/leaderboard` route and `pg`; keep database code out of client bundles. It requires `DATABASE_URL` and the tables from `db/schema.sql`. See `DATABASE.md` for Vercel setup.
- If the database is unavailable, `LeaderboardPanel` shows clearly labeled browser-local scores. Do not claim that shared storage works without a real database connection test.
- Never commit or request database credentials. Use parameterized queries and preserve per-language, per-date scores.
- Definitions currently use the attributed Wiktionary fallback in `src/lib/definitions.ts`; licensed dictionary providers are not configured.
- Useful checks: `bun run lint`, `bun run test`, and `bun run build`.
- Vercel builds use the `vercel` nitro preset in `vite.config.ts`.
