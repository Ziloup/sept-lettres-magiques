import { beforeEach, describe, expect, it } from "vitest";
import { progressKey, readProgress, writeProgress } from "@/lib/progress";
import type { Puzzle } from "@/lib/wordwheel";

const puzzle: Puzzle = {
  center: "a",
  outer: ["b", "c", "d", "e", "f", "g", "h", "i"],
  pangram: "abcdeefgh",
  solutions: [],
};
const date = "2026-12-23";

describe("progress hints", () => {
  beforeEach(() => localStorage.clear());

  it("defaults older saved progress to zero hints", () => {
    localStorage.setItem(
      progressKey("fr", date, puzzle),
      JSON.stringify({ found: ["abcd"], revealed: false }),
    );

    expect(readProgress("fr", date, puzzle)).toEqual({
      found: ["abcd"],
      revealed: false,
      hintsUsed: 0,
    });
  });

  it("persists the number of hints used", () => {
    writeProgress("en", date, puzzle, { found: [], revealed: false, hintsUsed: 3 });
    expect(readProgress("en", date, puzzle).hintsUsed).toBe(3);
  });

  it("migrates legacy French progress without losing it", () => {
    localStorage.setItem(
      `roue-${date}-${puzzle.center}-${puzzle.pangram}`,
      JSON.stringify({ found: ["abcd"], revealed: true }),
    );

    expect(readProgress("fr", date, puzzle)).toEqual({
      found: ["abcd"],
      revealed: true,
      hintsUsed: 0,
    });
  });
});
