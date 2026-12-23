import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeWord, puzzleForLanguage } from "@/lib/puzzles";

const words = (language: "en" | "de") =>
  readFileSync(resolve(process.cwd(), `public/words-${language}.txt`), "utf8")
    .split("\n")
    .filter(Boolean);

describe("multilingual puzzles", () => {
  it("normalizes each language without stripping German letters", () => {
    expect(normalizeWord("Élève", "fr")).toBe("eleve");
    expect(normalizeWord("Hello!", "en")).toBe("hello");
    expect(normalizeWord("Ärger", "de")).toBe("ärger");
    expect(normalizeWord("Straße", "de")).toBe("straße");
  });

  it.each(["en", "de"] as const)("builds a deterministic %s wheel", (language) => {
    const dictionary = words(language);
    const first = puzzleForLanguage(dictionary, "2026-12-23", language);
    const second = puzzleForLanguage(dictionary, "2026-12-23", language);

    expect(first).toEqual(second);
    expect(first.pangram).toHaveLength(9);
    expect(first.outer).toHaveLength(8);
    expect(first.solutions.length).toBeGreaterThan(0);
    expect(first.solutions).toContain(first.pangram);
  });
});
