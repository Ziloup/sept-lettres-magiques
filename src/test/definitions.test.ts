import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchDefinition,
  parseDeDefinitions,
  parseEnDefinitions,
  parseFrDefinitions,
} from "@/lib/definitions";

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

describe("English wikitext parsing", () => {
  const appleWikitext = `==English==
===Etymology===
The noun is derived from {{inh|en|enm|appel}}.
===Noun===
{{en-noun}}
# A [[common#Adjective|common]], [[firm#Adjective|firm]] [[fruit]] of the [[genus]] {{taxfmt|Malus|genus}}.
#: {{hypernyms|en|fruit|pome}}
## {{senseid|en|Q89}} The fruit of the tree {{taxfmt|Malus domestica|species}}. {{defdate|from 9th c.}}
##* {{RQ:Elyot|passage=All apples eaten.}}
## Something which resembles the fruit of {{taxfmt|Malus domestica|species}} ''({{senseno|en|Q89}})'' in shape.
### {{ellipsis of|en|Adam's apple|t=the lump in the throat}}.
====Translations====
* French: {{t|fr|[[pomme]]}}
===Verb===
# {{lb|en|transitive}} To [[make#Verb|make]] (something) appear like an apple ''({{senseno|en|Q89}})''
# {{lb|en|intransitive}}
## To [[become]] like an apple.
==Middle English==
===Noun===
# {{alt form|enm|appel}}
`;

  it("groups definitions by part of speech and drops examples and translations", () => {
    expect(parseEnDefinitions(appleWikitext)).toEqual([
      {
        label: "Noun",
        definitions: [
          "A common, firm fruit of the genus Malus.",
          "The fruit of the tree Malus domestica.",
          "Something which resembles the fruit of Malus domestica in shape.",
          "Ellipsis of Adam's apple (the lump in the throat).",
        ],
      },
      {
        label: "Verb",
        definitions: [
          "(transitive) To make (something) appear like an apple",
          "To become like an apple.",
        ],
      },
    ]);
  });

  it("returns empty array when no English chapter exists", () => {
    expect(parseEnDefinitions("==French==\n===Nom===\n# Un fruit.")).toEqual([]);
  });
});

describe("German wikitext parsing", () => {
  const hausWikitext = `== Haus ({{Sprache|Deutsch}}) ==
=== {{Wortart|Substantiv|Deutsch}}, {{n}} ===
{{Deutsch Substantiv Übersicht|Genus=n}}
{{Bedeutungen}}
:[1] zu einem bestimmten Zweck erbautes [[Gebäude]]
:[2] {{K|ugs.}} zum Wohnen dienendes [[Gebäude]]<ref name="Duden">{{Ref-Duden}}</ref>
:{{Beleg|Beispiel}}
{{Synonyme}}
:[1, 2] [[Winde]]
:[2] [[Wohnhaus]]
==== {{Übersetzungen}} ====
* Français : {{t|fr|[[maison]]}}
=== {{Wortart|Verb|Deutsch}} ===
{{Bedeutungen}}
:[1] etw. [[bauen]].
== Fremddt ==
`;

  it("reads definitions from Bedeutung blocks and drops synonyms and translations", () => {
    expect(parseDeDefinitions(hausWikitext)).toEqual([
      {
        label: "Substantiv (n)",
        definitions: [
          "zu einem bestimmten Zweck erbautes Gebäude",
          "(ugs.) zum Wohnen dienendes Gebäude",
        ],
      },
      { label: "Verb", definitions: ["etw. bauen."] },
    ]);
  });

  it("returns empty array when no German chapter exists", () => {
    expect(parseDeDefinitions("== Haus ==\n=== Substantiv ===\n:[1] Ein Gebäude.")).toEqual([]);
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

  it("tries search candidates until one has definitions in the language", async () => {
    const convWikitext = `== {{langue|conv}} ==
=== {{S|nom commun|conv}} ===
# Mot de code radiotéléphonique de l'[[OACI]].
`;
    const properWikitext = `== {{langue|fr}} ==
=== {{S|nom propre|fr}} ===
'''Écho''' {{fr-inv|e.ko}}
# Nymphe des montagnes de la mythologie grecque.
`;
    const echoWikitext = `== {{langue|fr}} ==
=== {{S|nom|fr}} ===
'''écho''' {{pron|eko|fr}} {{m}}
# Répercussion d'un son qui revient vers son point de départ.
`;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.searchParams.get("list") === "search") {
        return jsonResponse({
          query: {
            search: [{ title: "Echo" }, { title: "echo" }, { title: "Écho" }, { title: "écho" }],
          },
        });
      }
      const page = url.searchParams.get("page");
      if (page === "echo") {
        return jsonResponse({ parse: { wikitext: { "*": convWikitext } } });
      }
      if (page === "Écho") {
        return jsonResponse({ parse: { wikitext: { "*": properWikitext } } });
      }
      return jsonResponse({ parse: { wikitext: { "*": echoWikitext } } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchDefinition("fr", "echo");

    expect(result.groups).toEqual([
      {
        label: "Nom commun",
        definitions: ["Répercussion d'un son qui revient vers son point de départ."],
      },
    ]);
    expect(result.sourceUrl).toBe("https://fr.wiktionary.org/wiki/%C3%A9cho");
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("parses English wikitext with a part-of-speech label", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        parse: { wikitext: { "*": "==English==\n===Noun===\n# A round fruit." } },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchDefinition("en", "apple");

    expect(result.groups).toEqual([{ label: "Noun", definitions: ["A round fruit."] }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
