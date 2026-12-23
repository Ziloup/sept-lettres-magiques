import { createFileRoute } from "@tanstack/react-router";
import { isDateKey } from "@/lib/dates";
import { isLanguage } from "@/lib/languages";
import { listDailyScores, saveDailyScore } from "@/lib/leaderboard-db";

type ScorePayload = {
  playerId?: unknown;
  language?: unknown;
  date?: unknown;
  name?: unknown;
  foundCount?: unknown;
  hintsUsed?: unknown;
};

function databaseError(error: unknown) {
  console.error(
    "Leaderboard database request failed",
    error instanceof Error ? error.name : "Unknown error",
  );
  return Response.json({ error: "Database unavailable" }, { status: 500 });
}

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export const Route = createFileRoute("/api/leaderboard")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const language = url.searchParams.get("language") ?? "";
        const date = url.searchParams.get("date") ?? "";
        if (!isLanguage(language) || !isDateKey(date)) {
          return Response.json({ error: "Invalid request" }, { status: 400 });
        }
        try {
          return Response.json({ entries: await listDailyScores(language, date) });
        } catch (error) {
          return databaseError(error);
        }
      },
      POST: async ({ request }) => {
        if (!isSameOrigin(request)) {
          return Response.json({ error: "Forbidden" }, { status: 403 });
        }
        let body: ScorePayload;
        try {
          body = (await request.json()) as ScorePayload;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }
        if (!body || typeof body !== "object") {
          return Response.json({ error: "Invalid request" }, { status: 400 });
        }
        if (
          typeof body.playerId !== "string" ||
          typeof body.language !== "string" ||
          !isLanguage(body.language) ||
          typeof body.date !== "string" ||
          !isDateKey(body.date) ||
          typeof body.name !== "string" ||
          typeof body.foundCount !== "number" ||
          !Number.isInteger(body.foundCount) ||
          body.foundCount < 0 ||
          body.foundCount > 999 ||
          typeof body.hintsUsed !== "number" ||
          !Number.isInteger(body.hintsUsed) ||
          body.hintsUsed < 0 ||
          body.hintsUsed > 999
        ) {
          return Response.json({ error: "Invalid request" }, { status: 400 });
        }
        try {
          await saveDailyScore({
            playerId: body.playerId,
            language: body.language,
            date: body.date,
            name: body.name,
            foundCount: body.foundCount,
            hintsUsed: body.hintsUsed,
          });
          return Response.json({ ok: true });
        } catch (error) {
          if (error instanceof TypeError) {
            return Response.json({ error: "Invalid request" }, { status: 400 });
          }
          return databaseError(error);
        }
      },
    },
  },
});
