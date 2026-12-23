import type { Language } from "./languages";

export type LeaderboardEntry = {
  playerId: string;
  name: string;
  language: Language;
  date: string;
  foundCount: number;
  updatedAt: string;
};

const ENTRIES_KEY = "roue:leaderboard:v1";
const PLAYER_KEY = "roue:player:v1";

function readEntries(): LeaderboardEntry[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const value = JSON.parse(localStorage.getItem(ENTRIES_KEY) ?? "[]") as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter((entry): entry is LeaderboardEntry => {
      if (!entry || typeof entry !== "object") return false;
      const candidate = entry as Partial<LeaderboardEntry>;
      return (
        typeof candidate.playerId === "string" &&
        typeof candidate.name === "string" &&
        typeof candidate.language === "string" &&
        typeof candidate.date === "string" &&
        typeof candidate.foundCount === "number"
      );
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

export function getDailyEntries(language: Language, date: string) {
  return readEntries()
    .filter((entry) => entry.language === language && entry.date === date)
    .sort((a, b) => b.foundCount - a.foundCount || a.name.localeCompare(b.name));
}

export function saveDailyScore(input: {
  language: Language;
  date: string;
  name: string;
  foundCount: number;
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
    updatedAt: new Date().toISOString(),
  });
  writeEntries(entries.slice(-200));
}
