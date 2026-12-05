<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Dictionary is a static normalized list in public/mots.txt (accents stripped, built from Lexique 3.83 ∩ an-array-of-french-words, 9-letter words kept only when lemma frequency ≥ 2 per million in films or books; 4–8-letter words ≥ 1 per million, appended after the original list so existing daily wheels stay the same, no proper nouns, 4–9 letters, conjugated forms included), fetched client-side — keeps it out of the server bundle.
- Daily puzzle is deterministic from the local date seed in src/lib/wordwheel.ts (a single day can be replaced via RESEEDS without shifting other days; from RARE_FROM on, isRareDay restricts the super word to rare letters, gated by date so past/today wheels never change); progress lives in localStorage per date — no backend needed.
