import { Pool } from "pg";
import { isDateKey } from "./dates";
import { isLanguage, type Language } from "./languages";
import type { LeaderboardEntry } from "./leaderboard";

let pool: Pool | undefined;

function getPool() {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) throw new Error("DATABASE_URL is not configured");
  pool ??= new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
  });
  return pool;
}

function validateLanguage(value: string) {
  if (!isLanguage(value)) throw new TypeError("Invalid language");
  return value;
}

function validateDate(value: string) {
  if (!isDateKey(value)) throw new TypeError("Invalid date");
  return value;
}

function validateCount(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > 999) {
    throw new TypeError("Invalid count");
  }
  return value;
}

type ScoreRow = {
  player_id: string;
  name: string;
  language: Language;
  date: string | Date;
  found_count: number;
  hints_used: number;
  updated_at: string | Date;
};

function mapRow(row: ScoreRow): LeaderboardEntry {
  return {
    playerId: row.player_id,
    name: row.name,
    language: row.language,
    date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : row.date.slice(0, 10),
    foundCount: Number(row.found_count),
    hintsUsed: Number(row.hints_used),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  };
}

export async function listDailyScores(language: string, date: string) {
  validateLanguage(language);
  validateDate(date);
  const result = await getPool().query<ScoreRow>(
    `select p.id as player_id, p.display_name as name, s.language,
            s.puzzle_date as date, s.found_count, s.hints_used, s.updated_at
     from daily_scores s
     join players p on p.id = s.player_id
     where s.language = $1 and s.puzzle_date = $2
     order by (s.found_count * 3 - s.hints_used) desc, s.hints_used asc, p.display_name asc`,
    [language, date],
  );
  return result.rows.map(mapRow);
}

export async function saveDailyScore(input: {
  playerId: string;
  language: string;
  date: string;
  name: string;
  foundCount: number;
  hintsUsed: number;
}) {
  const playerId = input.playerId.trim();
  const name = input.name.trim();
  if (!playerId || playerId.length > 100) throw new TypeError("Invalid player");
  if (!name || name.length > 40) throw new TypeError("Invalid name");
  validateLanguage(input.language);
  validateDate(input.date);
  validateCount(input.foundCount);
  validateCount(input.hintsUsed);

  const client = await getPool().connect();
  try {
    await client.query("begin");
    await client.query(
      `insert into players (id, display_name) values ($1, $2)
       on conflict (id) do update set display_name = excluded.display_name`,
      [playerId, name],
    );
    await client.query(
      `insert into daily_scores
         (player_id, language, puzzle_date, found_count, hints_used, updated_at)
       values ($1, $2, $3, $4, $5, now())
       on conflict (player_id, language, puzzle_date) do update set
         found_count = excluded.found_count,
         hints_used = excluded.hints_used,
         updated_at = now()`,
      [playerId, input.language, input.date, input.foundCount, input.hintsUsed],
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
