import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArchivePanel } from "@/components/ArchivePanel";
import { puzzleForLanguage } from "@/lib/puzzles";
import { readProgress } from "@/lib/progress";
import type { Puzzle } from "@/lib/wordwheel";

vi.mock("@/lib/dates", () => ({ previousDates: () => ["2026-12-22"] }));
vi.mock("@/lib/puzzles", () => ({ puzzleForLanguage: vi.fn() }));
vi.mock("@/lib/progress", () => ({ readProgress: vi.fn() }));

const puzzle: Puzzle = {
  center: "a",
  outer: ["b", "a", "c"],
  pangram: "abaca",
  solutions: [],
};

describe("ArchivePanel", () => {
  beforeEach(() => {
    vi.mocked(puzzleForLanguage).mockReturnValue(puzzle);
    vi.mocked(readProgress).mockReturnValue({ found: [], revealed: false, hintsUsed: 0 });
  });

  it("highlights only the first center letter and keeps it first in the letter list", () => {
    const { container } = render(<ArchivePanel language="fr" words={[]} today="2026-12-23" />);

    const letters = container.querySelector(".archive-letters");
    const word = container.querySelector(".archive-pangram");

    expect(letters?.textContent).toBe("a · b · a · c");
    expect(word?.textContent).toBe("abaca");
    expect(letters?.querySelectorAll(".archive-center-letter")).toHaveLength(1);
    expect(word?.querySelectorAll(".archive-center-letter")).toHaveLength(1);
    expect(letters?.querySelector(".archive-center-letter")?.textContent).toBe("a");
    expect(word?.querySelector(".archive-center-letter")?.textContent).toBe("a");
  });
});
