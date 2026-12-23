export type Puzzle = { center: string; outer: string[]; pangram: string; solutions: string[] };

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromDate(date: string) {
  let h = 2166136261;
  for (const c of date) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Days whose wheel was replaced at the owner's request: date -> seed string used instead. */
const RESEEDS: Record<string, string> = { "2026-12-05": "2026-12-05#2" };
export const seedForDay = (date: string) => seedFromDate(RESEEDS[date] ?? date);

export function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[^a-z]/g, "");
}

/** Word must have 4+ letters, include the centre, and use each wheel tile at most once (pool = all 9 tiles). */
export function isValid(word: string, center: string, pool: string) {
  if (word.length < 4 || !word.includes(center)) return false;
  const left = [...pool];
  for (const c of word) {
    const k = left.indexOf(c);
    if (k < 0) return false;
    left.splice(k, 1);
  }
  return true;
}

/** Which tiles (index 0 = centre, 1..8 = outer) are consumed by the current input. */
export function usedTiles(input: string, tiles: string[]) {
  const counts: Record<string, number> = {};
  for (const c of input) counts[c] = (counts[c] ?? 0) + 1;
  return tiles.map((t) => {
    if ((counts[t] ?? 0) > 0) {
      counts[t]!--;
      return true;
    }
    return false;
  });
}

/** A wheel may contain at most three of the letters A, I, T, S. */
export function allowedPangram(w: string) {
  return ["a", "i", "t", "s"].filter((c) => w.includes(c)).length <= 3;
}

export type Hint = {
  word: string;
  prefix: string;
  length: number;
};

/** Hint for an unfound word: its first letters and length, plus the hidden target. */
export function hintFor(solutions: string[], found: string[], level: number): Hint | null {
  const left = solutions.filter((w) => !found.includes(w));
  if (!left.length) return null;
  const w = left[level % left.length]!;
  return { word: w, prefix: w.slice(0, 2), length: w.length };
}

export const RARE = /[jkqwxyz]/;
/** From RARE_FROM on, every third day (by seed) picks a super word with a rare letter (J K Q W X Y Z). Earlier days keep their original wheel. */
const RARE_FROM = "2026-12-06";
export const isRareDay = (date: string) => date >= RARE_FROM && seedForDay(date) % 3 === 0;
export const puzzleForDay = (words: string[], date: string) =>
  buildPuzzle(words, seedForDay(date), isRareDay(date));

export type PuzzleOptions = {
  minSolutions?: number;
  maxSolutions?: number;
  allowPangram?: (word: string) => boolean;
};

export function buildPuzzle(
  words: string[],
  seed: number,
  rare = false,
  options: PuzzleOptions = {},
): Puzzle {
  const r = rng(seed);
  const minSolutions = options.minSolutions ?? 15;
  const maxSolutions = options.maxSolutions ?? 60;
  const allowPangram = options.allowPangram ?? allowedPangram;
  const pangrams = words.filter(
    (w) => w.length === 9 && allowPangram(w) && (!rare || RARE.test(w)),
  );
  if (pangrams.length === 0) throw new Error("No pangram available");
  for (let attempt = 0; attempt < 500; attempt++) {
    const pangram = pangrams[Math.floor(r() * pangrams.length)] ?? "";
    const tiles = [...pangram];
    const ci = Math.floor(r() * tiles.length);
    const center = tiles[ci] ?? "";
    const solutions = words.filter((w) => isValid(w, center, pangram));
    if ((solutions.length >= minSolutions && solutions.length <= maxSolutions) || attempt === 499) {
      const outer = tiles.filter((_, i) => i !== ci).sort(() => r() - 0.5);
      return { center, outer, pangram, solutions: solutions.sort((a, b) => a.localeCompare(b)) };
    }
  }
  throw new Error("unreachable");
}
