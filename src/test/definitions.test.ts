import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchDefinition, parseDefinitions, parseFrDefinitions } from "@/lib/definitions";

describe("definition parsing", () => {
  it("reads English numbered definitions", () => {
    const extract = `== English ==\n=== Noun ===\n# A round fruit.\n# A tree that bears it.\n== French ==\n=== Nom ===\n# Une pomme.`;
    expect(parseDefinitions(extract, "en")).toEqual(["A round fruit.", "A tree that bears it."]);
  });

  it("reads French definition paragraphs", () => {
    const extract = `== Français ==\n=== Étymologie ===\nDu latin pomum.\n=== Nom commun ===\n(Botanique) Fruit du pommier, de forme ronde et à la chair ferme.\nLa pomme est un fruit charnu contenant des pépins.`;
    expect(parseDefinitions(extract, "fr")).toEqual([
      "(Botanique) Fruit du pommier, de forme ronde et à la chair ferme.",
      "La pomme est un fruit charnu contenant des pépins.",
    ]);
  });

  it("reads German numbered meanings", () => {
    const extract = `== Haus (Deutsch) ==\n=== Substantiv, n ===\nBedeutungen:\n[1] zu einem bestimmten Zweck erbautes Gebäude\n[2] zum Wohnen dienendes und genutztes Gebäude`;
    expect(parseDefinitions(extract, "de")).toEqual([
      "zu einem bestimmten Zweck erbautes Gebäude",
      "zum Wohnen dienendes und genutztes Gebäude",
    ]);
  });

  it("skips non-definition sections in French", () => {
    const extract = `== Français ==\n=== Étymologie ===\nDu latin.\n=== Prononciation ===\n[maɛ̃]\n=== Nom commun ===\nUn bâtiment destiné à servir d'habitation.\n=== Synonymes ===\nDemeure, logement.`;
    const result = parseDefinitions(extract, "fr");
    expect(result).toContain("Un bâtiment destiné à servir d'habitation.");
    expect(result.some((d) => d.includes("Du latin"))).toBe(false);
    expect(result.some((d) => d.includes("[maɛ̃]"))).toBe(false);
    expect(result.some((d) => d.includes("Demeure"))).toBe(false);
  });

  it("handles short definitions (>= 20 chars)", () => {
    const extract = `== Français ==\n=== Nom commun ===\nPetit arbre fruitier.\nUn autre sens assez long pour être valide.`;
    const result = parseDefinitions(extract, "fr");
    expect(result).toContain("Petit arbre fruitier.");
    expect(result).toContain("Un autre sens assez long pour être valide.");
  });

  it("filters out etymology and pronunciation lines", () => {
    const extract = `== Français ==\n=== Étymologie ===\nDu latin casa.\n=== Prononciation ===\n[mɛzɔ̃]\n=== Nom commun ===\nHabitation humaine.`;
    const result = parseDefinitions(extract, "fr");
    expect(result).toEqual(["Habitation humaine."]);
  });

  it("returns empty array when no definitions found", () => {
    const extract = `== Français ==\n=== Étymologie ===\nDu latin.\n=== Prononciation ===\n[test]\n`;
    expect(parseDefinitions(extract, "fr")).toEqual([]);
  });
});

describe("French wikitext parsing", () => {
  const torcherWikitext = `== {{langue|fr}} ==
=== {{S|étymologie}} ===
: (nom) De [[torchis]].
=== {{S|nom|fr}} ===
{{fr-rég|tɔʁ.ʃe}}
'''torcher''' {{pron|tɔʁ.ʃe|fr}} {{m}}
# Ouvrier qui construit des ouvrages en [[torchis]].
#* {{exemple|lang=fr}}
==== {{S|traductions}} ====
{{trad-début}}
* {{T|hr}} : krpač
{{trad-fin}}
=== {{S|verbe|fr}} ===
'''torcher''' {{pron|tɔʁ.ʃe|fr}} {{t|fr}} {{conj|grp=1|fr}}
# [[essuyer|Essuyer]], [[enlever]] la [[saleté]].
#* {{exemple | lang=fr
 | La table était bonne, et je jouissais largement de la permission de la quitter. — (Jules Barbey d'Aurevilly)
 | source={{w|Jules Barbey d'Aurevilly}}}}
## Essuyer le derrière, l'anus.
# {{populaire|fr}} Faire [[grossièrement]].
#* {{exemple | lang=fr | Cela est bien '''torché'''.}}
# [[bruler|Bruler]] avec une [[torche]], une [[torchère]].
==== {{S|dérivés}} ====
* [[torchage]]
* [[torchée]]
== Ancien français ==
=== {{S|nom|fr}} ===
# Vieille définition.
`;

  it("groups definitions by part of speech and drops examples and translations", () => {
    expect(parseFrDefinitions(torcherWikitext)).toEqual([
      {
        label: "Nom commun",
        definitions: ["Ouvrier qui construit des ouvrages en torchis."],
      },
      {
        label: "Verbe",
        definitions: [
          "Essuyer, enlever la saleté.",
          "Essuyer le derrière, l'anus.",
          "(Populaire) Faire grossièrement.",
          "Bruler avec une torche, une torchère.",
        ],
      },
    ]);
  });

  it("returns empty array when no French chapter exists", () => {
    expect(parseFrDefinitions("== English ==\n=== Noun ===\n# A fruit.")).toEqual([]);
  });

  it("drops definitions garbled by stripped templates", () => {
    const wikitext = `== {{langue|fr}} ==
=== {{S|nom|fr}} ===
# Fruit du pommier.
# de forme ou venant recouvrir une surface pour la {{nil}}, la {{nil}} ou la {{nil}}.
`;
    expect(parseFrDefinitions(wikitext)).toEqual([
      { label: "Nom commun", definitions: ["Fruit du pommier."] },
    ]);
  });
});

describe("fetchDefinition", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function jsonResponse(body: unknown) {
    return { ok: true, json: async () => body } as Response;
  }

  const hoteWikitext = `== {{langue|fr}} ==
=== {{S|nom|fr}} ===
'''hôte''' {{pron|ot|fr}} {{m}}
# Personne qui [[accueillir|accueille]] qqn dans sa maison.
#* {{exemple|lang=fr|Notre hôte est absent.}}
`;

  it("resolves accented titles through search when the direct lookup misses", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.searchParams.get("list") === "search") {
        return jsonResponse({ query: { search: [{ title: "hôte" }] } });
      }
      if (url.searchParams.get("page") === "hote") {
        return jsonResponse({ error: { code: "missingtitle" } });
      }
      return jsonResponse({ parse: { wikitext: { "*": hoteWikitext } } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchDefinition("fr", "hote");

    expect(result.groups).toEqual([
      { label: "Nom commun", definitions: ["Personne qui accueille qqn dans sa maison."] },
    ]);
    expect(result.sourceUrl).toBe("https://fr.wiktionary.org/wiki/h%C3%B4te");
    expect(result.cnrtlUrl).toBe("https://www.cnrtl.fr/definition/h%C3%B4te");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("ignores search results that do not match the word", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.searchParams.get("list") === "search") {
        return jsonResponse({ query: { search: [{ title: "hôtel" }] } });
      }
      return jsonResponse({ error: { code: "missingtitle" } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchDefinition("fr", "hote");

    expect(result.groups).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not search when the direct lookup succeeds", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ parse: { wikitext: { "*": hoteWikitext } } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchDefinition("fr", "hôte");

    expect(result.groups).toEqual([
      { label: "Nom commun", definitions: ["Personne qui accueille qqn dans sa maison."] },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps extract parsing for English with a part-of-speech label", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        query: { pages: { 1: { extract: "== English ==\n=== Noun ===\n# A round fruit." } } },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchDefinition("en", "apple");

    expect(result.groups).toEqual([{ label: "Noun", definitions: ["A round fruit."] }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
