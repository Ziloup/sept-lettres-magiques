import type { Language } from "./languages";

export type LeaderboardEntry = {
  playerId: string;
  name: string;
  language: Language;
  date: string;
  foundCount: number;
  hintsUsed: number;
  updatedAt: string;
};

const ENTRIES_KEY = "roue:leaderboard:v1";
const PLAYER_KEY = "roue:player:v1";

export const LEADERBOARD_CACHE_TTL_MS = 5 * 60 * 1000;

type SharedCacheEntry = {
  entries: LeaderboardEntry[];
  fetchedAt: number;
};

type DailyScoreInput = {
  language: Language;
  date: string;
  name: string;
  foundCount: number;
  hintsUsed: number;
};

const sharedCache = new Map<string, SharedCacheEntry>();

function sharedCacheKey(language: Language, date: string) {
  return `${language}:${date}`;
}

function readEntries(): LeaderboardEntry[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const value = JSON.parse(localStorage.getItem(ENTRIES_KEY) ?? "[]") as unknown;
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry): LeaderboardEntry[] => {
      if (!entry || typeof entry !== "object") return [];
      const candidate = entry as Partial<LeaderboardEntry>;
      if (
        typeof candidate.playerId !== "string" ||
        typeof candidate.name !== "string" ||
        typeof candidate.language !== "string" ||
        typeof candidate.date !== "string" ||
        typeof candidate.foundCount !== "number"
      ) {
        return [];
      }
      return [
        {
          playerId: candidate.playerId,
          name: candidate.name,
          language: candidate.language as Language,
          date: candidate.date,
          foundCount: candidate.foundCount,
          hintsUsed:
            typeof candidate.hintsUsed === "number" && Number.isFinite(candidate.hintsUsed)
              ? Math.max(0, Math.floor(candidate.hintsUsed))
              : 0,
          updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : "",
        },
      ];
    });
  } catch {
    return [];
  }
}

function writeEntries(entries: LeaderboardEntry[]) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
}

export function getPlayerId() {
  if (typeof localStorage === "undefined") return "local";
  const existing = localStorage.getItem(PLAYER_KEY);
  if (existing) return existing;
  const id = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
  localStorage.setItem(PLAYER_KEY, id);
  return id;
}

export function getPlayerName() {
  if (typeof localStorage === "undefined") return "";
  return localStorage.getItem(`${PLAYER_KEY}:name`) ?? "";
}

export function setPlayerName(name: string) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(`${PLAYER_KEY}:name`, name.trim());
}

function compareEntries(a: LeaderboardEntry, b: LeaderboardEntry) {
  const aScore = a.foundCount * 3 - a.hintsUsed;
  const bScore = b.foundCount * 3 - b.hintsUsed;
  return bScore - aScore || a.hintsUsed - b.hintsUsed || a.name.localeCompare(b.name);
}

export function getDailyEntries(language: Language, date: string) {
  return readEntries()
    .filter((entry) => entry.language === language && entry.date === date)
    .sort(compareEntries);
}

export function getCachedDailyEntries(language: Language, date: string) {
  const cached = sharedCache.get(sharedCacheKey(language, date));
  const localEntries = getDailyEntries(language, date);
  if (!cached) return localEntries;

  const entries = new Map<string, LeaderboardEntry>();
  for (const entry of cached.entries) entries.set(entry.playerId, entry);
  for (const entry of localEntries) {
    if (!entries.has(entry.playerId)) entries.set(entry.playerId, entry);
  }
  return Array.from(entries.values()).sort(compareEntries);
}

export function saveDailyScore(input: {
  language: Language;
  date: string;
  name: string;
  foundCount: number;
  hintsUsed?: number;
}) {
  const name = input.name.trim();
  if (!name) return;
  const playerId = getPlayerId();
  const entries = readEntries().filter(
    (entry) =>
      !(
        entry.playerId === playerId &&
        entry.language === input.language &&
        entry.date === input.date
      ),
  );
  entries.push({
    playerId,
    name,
    language: input.language,
    date: input.date,
    foundCount: Math.max(0, input.foundCount),
    hintsUsed: Math.max(0, Math.floor(input.hintsUsed ?? 0)),
    updatedAt: new Date().toISOString(),
  });
  writeEntries(entries.slice(-200));
}

function updateCachedDailyScore(input: DailyScoreInput) {
  const key = sharedCacheKey(input.language, input.date);
  const cached = sharedCache.get(key);
  const name = input.name.trim();
  if (!cached || !name) return;

  const playerId = getPlayerId();
  const entries = cached.entries.filter((entry) => entry.playerId !== playerId);
  entries.push({
    playerId,
    name,
    language: input.language,
    date: input.date,
    foundCount: input.foundCount,
    hintsUsed: input.hintsUsed,
    updatedAt: new Date().toISOString(),
  });
  entries.sort(compareEntries);
  sharedCache.set(key, { ...cached, entries });
}

export async function fetchDailyEntries(
  language: Language,
  date: string,
  { force = false }: { force?: boolean } = {},
) {
  const key = sharedCacheKey(language, date);
  const cached = sharedCache.get(key);
  if (!force && cached && Date.now() - cached.fetchedAt < LEADERBOARD_CACHE_TTL_MS) {
    return [...cached.entries].sort(compareEntries);
  }

  const params = new URLSearchParams({ language, date });
  const response = await fetch(`/api/leaderboard?${params}`);
  if (!response.ok) throw new Error("Leaderboard request failed");
  const data = (await response.json()) as { entries?: LeaderboardEntry[] };
  const entries = (Array.isArray(data.entries) ? data.entries : []).sort(compareEntries);
  sharedCache.set(key, { entries, fetchedAt: Date.now() });
  return entries;
}

export async function postDailyScore(input: DailyScoreInput) {
  try {
    const response = await fetch("/api/leaderboard", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...input, playerId: getPlayerId() }),
    });
    if (!response.ok) throw new Error("Leaderboard update failed");
    updateCachedDailyScore(input);
  } catch (error) {
    sharedCache.delete(sharedCacheKey(input.language, input.date));
    throw error;
  }
}
