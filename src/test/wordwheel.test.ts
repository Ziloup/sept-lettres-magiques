import { describe, expect, it } from "vitest";
import { buildPuzzle, isValid, normalize, usedTiles } from "@/lib/wordwheel";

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
  it("normalizes accents", () => expect(normalize("Élève")).toBe("eleve"));
});
