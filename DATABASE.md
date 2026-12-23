# Database configuration

The shared daily leaderboard uses Postgres through the server-only `/api/leaderboard` route. Scores are separate for French, English, and German, and each player has one score per language and puzzle date.

## Enable shared scores

1. Open the SQL editor in your Postgres provider and run `db/schema.sql`. This creates the `players` and `daily_scores` tables and the leaderboard index.
2. In your Vercel project, open **Settings → Environment Variables** and add `DATABASE_URL` with the provider's Postgres connection string. Add it to Production, and to Preview as well if you want shared scores on preview deployments.
3. Redeploy the Vercel project after saving the variable.

Never commit the connection string or paste it into chat, issues, or pull requests.

The API validates languages, calendar dates, names, player IDs, and score counts. Database queries are parameterized, and score updates run in a transaction.

## Local fallback

If `DATABASE_URL` is missing, the schema has not been applied, or the database cannot be reached, the score panel clearly says that shared scores are unavailable and shows scores stored in that browser instead. Game progress and word definitions do not depend on the database.
