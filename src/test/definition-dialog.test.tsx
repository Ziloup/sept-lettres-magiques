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

  it("shows French definitions in collapsible part-of-speech groups", async () => {
    const wikitext = `== {{langue|fr}} ==
=== {{S|nom|fr}} ===
'''torcher''' {{pron|tɔʁ.ʃe|fr}} {{m}}
# Ouvrier qui construit des ouvrages en [[torchis]].
#* {{exemple|lang=fr}}
=== {{S|verbe|fr}} ===
# [[essuyer|Essuyer]], [[enlever]] la [[saleté]].
#* {{exemple | lang=fr | Cela est bien '''torché'''.}}
`;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          ({
            ok: true,
            json: async () => ({ parse: { wikitext: { "*": wikitext } } }),
          }) as Response,
      ),
    );

    const { container } = render(
      <DefinitionDialog language="fr" word="torcher" onClose={() => {}} />,
    );

    expect(
      await screen.findByText("Ouvrier qui construit des ouvrages en torchis."),
    ).toBeInTheDocument();
    const groups = container.querySelectorAll("details");
    expect(groups).toHaveLength(2);
    expect(groups[0]).toHaveAttribute("open");
    expect(groups[1]).not.toHaveAttribute("open");
    expect(screen.getByText("Nom commun · 1")).toBeInTheDocument();
    expect(screen.getByText("Verbe · 1")).toBeInTheDocument();
    expect(screen.queryByText(/Cela est bien/)).not.toBeInTheDocument();
  });
});
