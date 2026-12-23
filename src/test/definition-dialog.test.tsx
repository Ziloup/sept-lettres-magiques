import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DefinitionDialog } from "@/components/DefinitionDialog";

describe("hint definition dialog", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("does not display the target word or its source URL", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          ({
            ok: true,
            json: async () => ({
              query: {
                pages: {
                  1: { extract: "== English ==\n=== Noun ===\n# A round fruit." },
                },
              },
            }),
          }) as Response,
      ),
    );

    render(<DefinitionDialog language="en" word="apple" showWord={false} onClose={() => {}} />);

    expect(await screen.findByText("A round fruit.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hint definition" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "apple" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Source: Wiktionary · CC BY-SA" })).toHaveAttribute(
      "href",
      "https://www.wiktionary.org/",
    );
  });
});
