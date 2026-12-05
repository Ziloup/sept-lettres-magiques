import { describe, expect, it } from "vitest";
import { buildPuzzle, isValid, normalize } from "@/lib/wordwheel";

const words = ["abcdefg", "abc", "bad", "cab", "ab", "xyz", "fade", "gaffe"];
describe("wordwheel", () => {
  it("requires center letter, 3+ letters and only wheel letters", () => {
    const s = new Set("abcdefg");
    expect(isValid("cab", "a", s)).toBe(true);
    expect(isValid("ab", "a", s)).toBe(false);
    expect(isValid("bed", "a", s)).toBe(false);
    expect(isValid("bax", "a", s)).toBe(false);
  });
  it("puzzle is deterministic and includes the 7-letter word", () => {
    const p = buildPuzzle(words, 42);
    expect(buildPuzzle(words, 42)).toEqual(p);
    expect(p.solutions).toContain("abcdefg");
    expect(p.outer).toHaveLength(6);
  });
  it("normalizes accents", () => expect(normalize("Élève")).toBe("eleve"));
});
