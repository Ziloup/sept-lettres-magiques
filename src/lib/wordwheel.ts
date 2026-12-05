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

export function normalize(s: string) {
  return s.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[^a-z]/g, "");
}

export function isValid(word: string, center: string, letters: Set<string>) {
  if (word.length < 4 || !word.includes(center)) return false;
  if (new Set(word).size !== word.length) return false;
  for (const c of word) if (!letters.has(c)) return false;
  return true;
}

export function buildPuzzle(words: string[], seed: number): Puzzle {
  const r = rng(seed);
  const pangrams = words.filter((w) => new Set(w).size === 9 && w.length <= 12);
  for (let attempt = 0; attempt < 200; attempt++) {
    const pangram = pangrams[Math.floor(r() * pangrams.length)] ?? "";
    const letters = [...new Set(pangram)];
    const center = letters[Math.floor(r() * letters.length)] ?? "";
    const set = new Set(letters);
    const solutions = words.filter((w) => isValid(w, center, set));
    if ((solutions.length >= 20 && solutions.length <= 120) || attempt === 199) {
      const outer = letters.filter((l) => l !== center).sort(() => r() - 0.5);
      return { center, outer, pangram, solutions: solutions.sort((a, b) => a.localeCompare(b)) };
    }
  }
  throw new Error("unreachable");
}
