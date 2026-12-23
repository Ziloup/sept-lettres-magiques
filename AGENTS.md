# Project guidance

- Stack: React 19, TanStack Start/Router, Vite, Tailwind CSS 4, and Bun.
- Lovable is not part of the current workflow; edit the repository directly.
- `src/routeTree.gen.ts` is generated; do not edit it by hand.
- Preserve `.lovable/north-star/` unless the user explicitly approves deleting it.
- Dictionaries are static client-side lists: French in `public/mots.txt`, English in `public/words-en.txt`, and German in `public/words-de.txt`. See `THIRD_PARTY_NOTICES.md` for sources and licenses.
- French puzzle generation preserves the existing date seed, `RESEEDS`, and rare-letter rules in `src/lib/wordwheel.ts`. English and German use language-namespaced seeds in `src/lib/puzzles.ts`.
- Progress lives in localStorage per language, date, and puzzle. Existing French progress keys are migrated on read.
- The basic daily leaderboard is intentionally local-only. Do not present it as a shared multi-player service until persistent backend storage is added. `db/schema.sql` is prepared but has not been applied to a hosted database.
- Definitions currently use the attributed Wiktionary fallback in `src/lib/definitions.ts`; licensed dictionary providers are not configured.
- Useful checks: `bun run lint`, `bun run test`, and `bun run build`.
- Vercel builds use the `vercel` nitro preset in `vite.config.ts`.
