import type { Language } from "./languages";
import type { Puzzle } from "./wordwheel";

export type Progress = {
  found: string[];
  revealed: boolean;
};

const EMPTY_PROGRESS: Progress = { found: [], revealed: false };

export function progressKey(language: Language, date: string, puzzle: Puzzle) {
  return `roue:v2:${language}:${date}:${puzzle.center}:${puzzle.pangram}`;
}

function parseProgress(value: string | null): Progress {
  if (!value) return EMPTY_PROGRESS;
  try {
    const parsed = JSON.parse(value) as { found?: unknown; revealed?: unknown };
    return {
      found: Array.isArray(parsed.found)
        ? parsed.found.filter((word): word is string => typeof word === "string")
        : [],
      revealed: parsed.revealed === true,
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function readProgress(language: Language, date: string, puzzle: Puzzle): Progress {
  if (typeof localStorage === "undefined") return EMPTY_PROGRESS;
  const key = progressKey(language, date, puzzle);
  const legacyKey = `roue-${date}-${puzzle.center}-${puzzle.pangram}`;
  const value =
    localStorage.getItem(key) ?? (language === "fr" ? localStorage.getItem(legacyKey) : null);
  return parseProgress(value);
}

export function writeProgress(
  language: Language,
  date: string,
  puzzle: Puzzle,
  progress: Progress,
) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(progressKey(language, date, puzzle), JSON.stringify(progress));
}
