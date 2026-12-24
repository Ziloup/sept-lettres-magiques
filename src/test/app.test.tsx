import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Index } from "@/routes/index";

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
    vi.unstubAllGlobals();
  });

  it("counts a hint in the daily score panel", async () => {
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "💡 Indice" }));
    const hintDefinitionButton = await screen.findByRole("button", {
      name: "Voir la définition sans révéler le mot",
    });
    expect(hintDefinitionButton).toHaveTextContent("?");
    expect(hintDefinitionButton).toHaveClass("rounded-full");

    const scoresButton = screen.getByRole("button", { name: "Scores du jour" });
    expect(scoresButton).not.toHaveTextContent("Scores du jour");
    fireEvent.click(scoresButton);
    fireEvent.change(screen.getByRole("textbox", { name: "Votre nom" }), {
      target: { value: "Ada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText(/1 indice/)).toBeInTheDocument();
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

  it("keeps the header controls large and icon-only", async () => {
    render(<Index />);

    expect(await screen.findByText(/mots trouvés/)).toBeInTheDocument();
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
