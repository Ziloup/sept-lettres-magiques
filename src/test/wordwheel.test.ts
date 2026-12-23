import { describe, expect, it } from "vitest";
import {
  allowedPangram,
  buildPuzzle,
  hintFor,
  isValid,
  normalize,
  usedTiles,
} from "@/lib/wordwheel";

const words = ["abcdeefgh", "abcd", "bade", "cab", "xyzw", "face", "fee", "beef", "gaffe"];
describe("wordwheel", () => {
  it("requires center letter, 4+ letters and only wheel tiles", () => {
    const pool = "abcdeefgh";
    expect(isValid("face", "a", pool)).toBe(true);
    expect(isValid("cab", "a", pool)).toBe(false);
    expect(isValid("bide", "a", pool)).toBe(false);
    expect(isValid("baxe", "a", pool)).toBe(false);
  });
  it("each tile once, duplicate tiles each usable once", () => {
    const pool = "abcdeefgh";
    expect(isValid("beefa", "a", pool)).toBe(true);
    expect(isValid("beeea", "a", pool)).toBe(false);
    expect(isValid("baba", "a", pool)).toBe(false);
  });
  it("marks used tiles one per letter occurrence", () => {
    expect(usedTiles("ee", ["a", "e", "b", "e", "e"])).toEqual([false, true, false, true, false]);
  });
  it("puzzle is deterministic and includes the 9-letter word", () => {
    const p = buildPuzzle(words, 42);
    expect(buildPuzzle(words, 42)).toEqual(p);
    expect(p.solutions).toContain("abcdeefgh");
    expect(p.outer).toHaveLength(8);
  });
  it("never allows A, I, T and S together", () => {
    expect(allowedPangram("statiques")).toBe(false);
    expect(allowedPangram("abcdeefgh")).toBe(true);
    expect(buildPuzzle(["statiques", "abcdeefgh"], 1).pangram).toBe("abcdeefgh");
  });
  it("hint points to an unfound word", () => {
    expect(hintFor(["face", "bade"], ["face"], 0)).toEqual({
      word: "bade",
      prefix: "ba",
      length: 4,
    });
    expect(hintFor(["face"], ["face"], 0)).toBeNull();
  });
  it("normalizes accents", () => expect(normalize("Élève")).toBe("eleve"));
});

describe("reseeded days", () => {
  it("replaced day uses its override seed, other days unchanged", async () => {
    const { seedForDay, seedFromDate } = await import("@/lib/wordwheel");
    expect(seedForDay("2026-12-05")).toBe(seedFromDate("2026-12-05#2"));
    expect(seedForDay("2026-12-06")).toBe(seedFromDate("2026-12-06"));
  });
});

describe("rare-letter days", () => {
  it("rare day picks a super word with J K Q W X Y Z; earlier days untouched", async () => {
    const { buildPuzzle, isRareDay } = await import("@/lib/wordwheel");
    expect(buildPuzzle(["abcdeefgh", "abcdeefgx"], 3, true).pangram).toBe("abcdeefgx");
    expect(isRareDay("2026-12-05")).toBe(false);
    expect(isRareDay("2026-12-06")).toBe(true);
  });
});
