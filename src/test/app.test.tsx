import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Index } from "@/routes/index";
import { dateKey } from "@/lib/dates";
import { puzzleForLanguage } from "@/lib/puzzles";
import { progressKey } from "@/lib/progress";
import { hintFor } from "@/lib/wordwheel";

const dictionaries: Record<string, string> = {
  "/mots.txt": readFileSync(resolve(process.cwd(), "public/mots.txt"), "utf8"),
  "/words-en.txt": readFileSync(resolve(process.cwd(), "public/words-en.txt"), "utf8"),
  "/words-de.txt": readFileSync(resolve(process.cwd(), "public/words-de.txt"), "utf8"),
};

describe("app screen", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown) => {
        const body = dictionaries[String(input)];
        return {
          ok: body !== undefined,
          status: body === undefined ? 404 : 200,
          text: async () => body ?? "",
        } as Response;
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("counts one index per opened hint without stacking", async () => {
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "💡 Indice" }));
    const hintDefinitionButton = await screen.findByRole("button", {
      name: "Voir la définition sans révéler le mot",
    });
    expect(hintDefinitionButton).toHaveTextContent("?");
    expect(hintDefinitionButton).toHaveClass("rounded-xl", "bg-secondary");

    const hintFields = document.querySelector(".game-hint")!;
    expect(hintFields.children[0]).toHaveTextContent("+");
    expect(hintFields.children[1]).toHaveClass("bg-secondary", "font-mono");
    expect(hintFields.children[2]).toBe(hintDefinitionButton);
    for (const field of Array.from(hintFields.children)) {
      expect(field).toHaveClass("bg-secondary");
    }
    fireEvent.click(screen.getByRole("button", { name: "Révéler la prochaine lettre" }));
    fireEvent.click(hintDefinitionButton);
    fireEvent.click(await screen.findByRole("button", { name: "Fermer" }));

    const scoresButton = screen.getByRole("button", { name: "Scores du jour" });
    expect(scoresButton).not.toHaveTextContent("Scores du jour");
    fireEvent.click(scoresButton);
    fireEvent.change(screen.getByRole("textbox", { name: "Votre nom" }), {
      target: { value: "Ada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Ada")).toBeInTheDocument();
    expect(await screen.findByText(/1 indice/)).toBeInTheDocument();
  });

  it("reveals one missing hint letter at a time", async () => {
    const today = dateKey();
    const puzzle = puzzleForLanguage(dictionaries["/mots.txt"]!.split("\n"), today, "fr");
    const hint = hintFor(puzzle.solutions, [], 0)!;
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "💡 Indice" }));

    const pattern = () => document.querySelector(".game-hint p")!;
    const expectedPattern = (letterCount: number) =>
      hint.word.slice(0, letterCount).padEnd(hint.length, "_").toUpperCase();
    expect(pattern()).toHaveTextContent(expectedPattern(hint.prefix.length));

    const revealButton = screen.getByRole("button", { name: "Révéler la prochaine lettre" });
    for (let letterCount = hint.prefix.length; letterCount < hint.word.length; letterCount++) {
      fireEvent.click(revealButton);
      expect(pattern()).toHaveTextContent(expectedPattern(letterCount + 1));
    }
    expect(revealButton).toBeDisabled();
  });

  it("switches languages and opens the archive", async () => {
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "English" }));

    expect(await screen.findByText(/words found/)).toBeInTheDocument();
    expect(document.documentElement.dataset["language"]).toBe("en");

    const archiveButton = screen.getByRole("button", { name: "Archive" });
    expect(archiveButton).not.toHaveTextContent("Archive");
    fireEvent.click(archiveButton);
    expect(await screen.findByText("The last 10 days")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    fireEvent.click(screen.getByRole("button", { name: "Deutsch" }));
    expect(await screen.findByText(/Wörter gefunden/)).toBeInTheDocument();
    expect(document.documentElement.dataset["language"]).toBe("de");

    fireEvent.click(screen.getByRole("button", { name: "Dunkelmodus aktivieren" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("makes the found words list scrollable", async () => {
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    expect(document.querySelector(".found-words-list")).toHaveClass("overflow-y-auto");
  });

  it("sorts all found words alphabetically and expands the list", async () => {
    const today = dateKey();
    const puzzle = puzzleForLanguage(dictionaries["/mots.txt"]!.split("\n"), today, "fr");
    const found = puzzle.solutions.slice(0, 12).reverse();
    localStorage.setItem(
      progressKey("fr", today, puzzle),
      JSON.stringify({ found, revealed: false, hintsUsed: 0 }),
    );
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    const list = document.querySelector(".found-words-list")!;
    expect(list.querySelectorAll("button")).toHaveLength(12);
    expect(Array.from(list.querySelectorAll("button"), (button) => button.textContent)).toEqual(
      [...found].sort((a, b) => a.localeCompare(b, "fr-FR")),
    );
    expect(list).toHaveAttribute("data-no-swipe");
    expect(list).not.toHaveClass("found-words-list-expanded");

    fireEvent.touchStart(list, { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchEnd(list, { changedTouches: [{ clientX: 100, clientY: 105 }] });
    expect(document.documentElement.dataset["language"]).toBe("fr");

    fireEvent.click(screen.getByRole("button", { name: /Voir tout/ }));
    expect(list).toHaveClass("found-words-list-expanded");
    expect(screen.getByRole("button", { name: "Masquer" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "Masquer" }));
    expect(list).not.toHaveClass("found-words-list-expanded");
  });

  it("closes panels from the backdrop but not from inside", async () => {
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    const archiveDialog = await screen.findByRole("dialog", { name: "Les 10 derniers jours" });
    fireEvent.click(archiveDialog);
    expect(archiveDialog).toBeInTheDocument();
    fireEvent.click(document.querySelector(".panel-overlay")!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Scores du jour" }));
    const scoresDialog = await screen.findByRole("dialog", { name: "Scores du jour" });
    fireEvent.click(scoresDialog);
    expect(scoresDialog).toBeInTheDocument();
    fireEvent.click(document.querySelector(".panel-overlay")!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("animates super-word letters before the star and clears after one second", async () => {
    const today = dateKey();
    const puzzle = puzzleForLanguage(dictionaries["/mots.txt"]!.split("\n"), today, "fr");
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    vi.useFakeTimers();
    for (const letter of puzzle.pangram) {
      fireEvent.keyDown(window, { key: letter });
    }
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));

    const celebration = document.querySelector(".pangram-celebration")!;
    const letters = celebration.querySelectorAll(".pangram-letter");
    expect(letters).toHaveLength(Array.from(puzzle.pangram).length);
    expect(letters[0]).toHaveStyle("animation-delay: 0ms");
    expect(letters[1]).toHaveStyle("animation-delay: 70ms");
    const star = celebration.querySelector(".pangram-star")!;
    expect(star).toHaveTextContent("★");
    expect(star).toHaveStyle(`animation-delay: ${Array.from(puzzle.pangram).length * 70}ms`);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(document.querySelector(".pangram-celebration")).not.toBeInTheDocument();
  });

  it("shows typed letters above the wheel with corner icon actions and no text field", async () => {
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Mot" })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "a" });
    fireEvent.keyDown(window, { key: "b" });
    expect(document.querySelector(".game-wheel-input")).toHaveTextContent("AB");

    expect(document.querySelector(".game-wheel-actions")).not.toBeInTheDocument();
    const face = document.querySelector(".game-wheel-face")!;
    expect(face).toHaveClass("my-6");
    const corners: [string, string, string][] = [
      ["💡 Indice", "-left-6", "-top-6"],
      ["Mélanger les lettres", "-right-6", "-top-6"],
      ["Effacer", "-bottom-6", "-left-6"],
      ["Valider", "-bottom-6", "-right-6"],
    ];
    for (const [name, first, second] of corners) {
      const button = screen.getByRole("button", { name });
      expect(face.contains(button)).toBe(true);
      expect(button).toHaveClass("absolute", first, second, "h-14", "w-14");
      expect(button.querySelector("svg")).toHaveClass("h-6", "w-6");
      expect(button).not.toHaveTextContent(name);
    }
  });

  it("lights up wheel letters sequentially when a word is found", async () => {
    const today = dateKey();
    const puzzle = puzzleForLanguage(dictionaries["/mots.txt"]!.split("\n"), today, "fr");
    const word = puzzle.solutions.find((solution) => solution !== puzzle.pangram)!;
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    vi.useFakeTimers();
    for (const letter of word) {
      fireEvent.keyDown(window, { key: letter });
    }
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));

    const tiles = Array.from(document.querySelectorAll(".game-wheel-face button"));
    const lit = () => tiles.filter((tile) => tile.classList.contains("bg-white"));
    expect(lit()).toHaveLength(1);
    expect(document.querySelector(".tile-found-pulse")).toBeInTheDocument();

    for (let step = 2; step <= word.length; step++) {
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(lit()).toHaveLength(step);
    }

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(lit()).toHaveLength(0);
    expect(document.querySelector(".tile-found-pulse")).not.toBeInTheDocument();
  });

  it("tours the ring to the new segment before filling it", async () => {
    const today = dateKey();
    const puzzle = puzzleForLanguage(dictionaries["/mots.txt"]!.split("\n"), today, "fr");
    const found = puzzle.solutions.slice(0, 2);
    const word = puzzle.solutions.find(
      (solution) => !found.includes(solution) && solution !== puzzle.pangram,
    )!;
    localStorage.setItem(
      progressKey("fr", today, puzzle),
      JSON.stringify({ found, revealed: false, hintsUsed: 0 }),
    );
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    vi.useFakeTimers();
    for (const letter of word) {
      fireEvent.keyDown(window, { key: letter });
    }
    fireEvent.click(screen.getByRole("button", { name: "Valider" }));

    const segments = () => Array.from(document.querySelectorAll(".progress-segment"));
    const foundSegments = () => document.querySelectorAll(".progress-segment-found");
    const tour = () => document.querySelector(".progress-segment-tour");
    expect(foundSegments()).toHaveLength(2);
    expect(tour()).not.toBeInTheDocument();

    for (let step = 0; step < word.length; step++) {
      act(() => {
        vi.advanceTimersByTime(300);
      });
    }

    expect(tour()).toHaveAttribute("stroke", "oklch(1 0 0)");
    expect(tour()?.getAttribute("d")).toBe(segments()[0]!.getAttribute("d"));
    expect(foundSegments()).toHaveLength(2);

    for (const expectedIndex of [1, 2]) {
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(tour()?.getAttribute("d")).toBe(segments()[expectedIndex]!.getAttribute("d"));
      expect(foundSegments()).toHaveLength(2);
    }

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(tour()).not.toBeInTheDocument();
    expect(foundSegments()).toHaveLength(3);
  });

  it("pulses a held tile with a smooth white glow", async () => {
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();

    const tile = document.querySelector(".game-wheel-face button")!;
    fireEvent.pointerDown(tile);
    expect(tile.classList.contains("tile-press")).toBe(true);
    expect(tile.classList.contains("text-black")).toBe(true);

    fireEvent.pointerUp(tile);
    expect(tile.classList.contains("tile-press")).toBe(false);
  });

  it("arranges the header with consistent icon-only controls", async () => {
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    const header = document.querySelector(".game-header")!;
    expect(header.children[0]).toHaveClass("game-language-options");
    expect(header.children[1]).toHaveClass("game-title-block");
    expect(header.children[2]).toHaveClass("game-header-controls");
    const languageButtons = header.querySelectorAll(".game-language-button");
    expect(languageButtons).toHaveLength(3);
    for (const button of languageButtons) {
      expect(button).toHaveClass("h-10", "w-10");
    }
    for (const name of ["Archive", "Scores du jour", "Activer le mode sombre"]) {
      const button = screen.getByRole("button", { name });
      expect(button).toHaveClass("h-10", "w-10");
      expect(button.querySelector("svg")).toHaveClass("h-5", "w-5");
      expect(button).not.toHaveTextContent(name);
    }
  });

  it("changes languages with horizontal swipes and ignores vertical scrolls", async () => {
    render(<Index />);
    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();

    const initialScreen = document.querySelector(".language-screen")!;
    fireEvent.touchStart(initialScreen, { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchEnd(initialScreen, { changedTouches: [{ clientX: 210, clientY: 250 }] });
    expect(document.documentElement.dataset["language"]).toBe("fr");

    fireEvent.touchStart(initialScreen, { touches: [{ clientX: 220, clientY: 200 }] });
    fireEvent.touchEnd(initialScreen, { changedTouches: [{ clientX: 100, clientY: 205 }] });
    expect(await screen.findByText(/words found/)).toBeInTheDocument();
    expect(document.documentElement.dataset["language"]).toBe("en");

    const englishScreen = document.querySelector(".language-screen")!;
    fireEvent.touchStart(englishScreen, { touches: [{ clientX: 100, clientY: 200 }] });
    fireEvent.touchEnd(englishScreen, { changedTouches: [{ clientX: 220, clientY: 205 }] });
    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    expect(document.documentElement.dataset["language"]).toBe("fr");
  });
});
