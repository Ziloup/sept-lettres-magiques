# Database configuration

No hosted database is connected to this workspace. `db/schema.sql` contains the Postgres schema for the future shared daily leaderboard, including per-language scores and hint counts.

To enable shared scores:

1. Create a Postgres project with Supabase, Neon, Vercel Postgres, or another Postgres provider.
2. Apply `db/schema.sql` to that project.
3. Provide the connection through the deployment's secret environment settings as `DATABASE_URL`; never commit credentials.
4. Replace the local browser score adapter with a server-side API that uses parameterized queries, validates language/date/counts, and rate-limits writes.

The current browser-local score panel remains a preview until those steps are completed.
