# Project guidance

- Stack: React 19, TanStack Start/Router, Vite, Tailwind CSS 4, and Bun.
- Lovable is not part of the current workflow; edit the repository directly.
- `src/routeTree.gen.ts` is generated; do not edit it by hand.
- Preserve `.lovable/north-star/` unless the user explicitly approves deleting it.
- Dictionary: a static normalized list in `public/mots.txt` (accents stripped, built from Lexique 3.83 ∩ an-array-of-french-words; 9-letter words require lemma frequency ≥ 2 per million in films or books; 4–8-letter words require ≥ 1 per million; no proper nouns; 4–9 letters; conjugated forms included). It is fetched client-side to keep it out of the server bundle.
- Daily puzzle: deterministic from the local date seed in `src/lib/wordwheel.ts`. A single day can be replaced via `RESEEDS` without shifting other days; from `RARE_FROM` on, `isRareDay` restricts the super word to rare letters without changing past or current wheels. Progress lives in localStorage per date.
- The app currently has no database or server functions.
- Useful checks: `bun run lint`, `bun run test`, and `bun run build`.
- Vercel builds use the `vercel` nitro preset in `vite.config.ts`.
