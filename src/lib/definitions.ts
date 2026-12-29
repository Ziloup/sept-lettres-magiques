import type { Language } from "./languages";

export type DefinitionResult = {
  definitions: string[];
  sourceUrl: string;
  cnrtlUrl?: string;
};

type WikiResponse = {
  query?: {
    pages?: Record<string, { extract?: string }>;
  };
};

const languageHeadings: Record<Language, RegExp> = {
  en: /^==\s*English\s*==\s*$/,
  fr: /^==\s*Français\s*==\s*$/,
  de: /^==\s*.*\(Deutsch\).*==\s*$/,
};

const definitionHeadings: Record<Language, RegExp> = {
  en: /^===\s*(Noun|Verb|Adjective|Adverb|Pronoun|Preposition|Conjunction|Interjection|Determiner|Numeral|Particle)\b/i,
  fr: /^===\s*(Nom|Verbe|Adjectif|Adverbe|Pronom|Préposition|Conjonction|Interjection|Déterminant|Numéral|Particule)\b/i,
  de: /^===\s*.*(Substantiv|Verb|Adjektiv|Adverb|Pronomen|Präposition|Konjunktion|Interjektion|Artikel|Zahlwort|Partikel)/i,
};

function languageSection(extract: string, language: Language) {
  const lines = extract.split("\n");
  const start = lines.findIndex((line) => languageHeadings[language].test(line.trim()));
  if (start < 0) return extract;
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index++) {
    const line = lines[index]?.trim() ?? "";
    if (/^==[^=].*==\s*$/.test(line) && !line.startsWith("===")) {
      end = index;
      break;
    }
  }
  return lines.slice(start + 1, end).join("\n");
}

function definitionSection(section: string, language: Language) {
  const lines = section.split("\n");
  const start = lines.findIndex((line) => definitionHeadings[language].test(line.trim()));
  if (start < 0) return section;
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index++) {
    const line = lines[index]?.trim() ?? "";
    if (/^===?\s*.*===?\s*$/.test(line)) {
      end = index;
      break;
    }
  }
  return lines.slice(start + 1, end).join("\n");
}

function cleanDefinition(line: string) {
  return line
    .replace(/<[^>]*>/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#+\s*/, "")
    .replace(/^\[\d+\]\s*/, "")
    .replace(/^\*\s*/, "")
    .trim();
}

const NON_DEFINITION_PATTERNS: Record<Language, RegExp> = {
  en: /^(Etymology|Pronunciation|Derived terms|Related terms|See also|References|External links|Anagrams|Hyphenation|Usage notes|Alternative forms|Synonyms|Antonyms|Hypernyms|Hyponyms|Meronyms|Holonyms|Coordinate terms|Translations|Descendants|Inherited from|From)/i,
  fr: /^(Étymologie|Prononciation|Dérivés|Termes apparentés|Voir aussi|Références|Liens externes|Anagrammes|Synonymes|Antonymes|Hyperonymes|Hypronymes|Méronymes|Holonymes|Termes coordinés|Traductions|Descendants|Issu de|Du)/i,
  de: /^(Worttrennung|Aussprache|Reime|Grammatik|Etymologie|Synonyme|Antonyme|Hyperonym|Hyponym|Partial|Kohyponym|Übersetzungen|Nachkommen|Erbt von|Von)/i,
};

export function parseDefinitions(extract: string, language: Language) {
  const section = definitionSection(languageSection(extract, language), language);
  const lines = section
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  let candidates: string[];

  if (language === "en") {
    candidates = lines.filter((line) => line.startsWith("#"));
  } else if (language === "de") {
    candidates = lines.filter((line) => /^\[\d+\]/.test(line));
  } else {
    candidates = lines.filter((line) => {
      if (line.length < 15 || line.startsWith("===") || line.startsWith("Note")) return false;
      if (/^===.*===$/.test(line)) return false;
      if (NON_DEFINITION_PATTERNS[language].test(line)) return false;
      return !line.includes("\\p") && !line.includes("IPA:") && !line.includes("API:");
    });
  }

  if (candidates.length === 0) {
    candidates = lines.filter((line) => {
      const cleaned = cleanDefinition(line);
      if (/^===.*===$/.test(cleaned)) return false;
      return (
        cleaned.length >= 15 &&
        !NON_DEFINITION_PATTERNS[language].test(cleaned) &&
        !/^(Note|Worttrennung|Aussprache|Reime|IPA:|API:)/i.test(cleaned)
      );
    });
  }

  return [...new Set(candidates.map(cleanDefinition).filter(Boolean))].slice(0, 3);
}

export async function fetchDefinition(language: Language, word: string): Promise<DefinitionResult> {
  const title = language === "de" ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  const sourceUrl = `https://${language}.wiktionary.org/wiki/${encodeURIComponent(title)}`;
  const cnrtlUrl = language === "fr" ? `https://www.cnrtl.fr/definition/${encodeURIComponent(word)}` : undefined;
  const params = new URLSearchParams({
    action: "query",
    prop: "extracts",
    explaintext: "1",
    titles: title,
    format: "json",
    origin: "*",
  });
  const response = await fetch(`https://${language}.wiktionary.org/w/api.php?${params}`);
  if (!response.ok) throw new Error(`Definition request failed: ${response.status}`);
  const data = (await response.json()) as WikiResponse;
  const extract = Object.values(data.query?.pages ?? {})[0]?.extract;
  if (!extract) return { definitions: [], sourceUrl, cnrtlUrl };
  const definitions = parseDefinitions(extract, language);
  return { definitions, sourceUrl, cnrtlUrl };
}
