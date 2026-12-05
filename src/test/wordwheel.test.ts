import { describe, expect, it } from "vitest";
import { buildPuzzle, isValid, normalize } from "@/lib/wordwheel";

const words = ["abcdefghi", "abcd", "bade", "cab", "xyzw", "face", "gaffe"];
describe("wordwheel", () => {
  it("requires center letter, 4+ letters and only wheel letters", () => {
    const s = new Set("abcdefghi");
    expect(isValid("face", "a", s)).toBe(true);
    expect(isValid("cab", "a", s)).toBe(false);
    expect(isValid("baba", "a", s)).toBe(false);
    expect(isValid("bide", "a", s)).toBe(false);
    expect(isValid("baxe", "a", s)).toBe(false);
  });
  it("puzzle is deterministic and includes the 9-letter word", () => {
    const p = buildPuzzle(words, 42);
    expect(buildPuzzle(words, 42)).toEqual(p);
    expect(p.solutions).toContain("abcdefghi");
    expect(p.outer).toHaveLength(8);
  });
  it("normalizes accents", () => expect(normalize("Élève")).toBe("eleve"));
});
