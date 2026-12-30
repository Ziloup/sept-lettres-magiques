import { normalize } from "./wordwheel";
import type { Language } from "./languages";

export type DefinitionGroup = {
  label?: string;
  definitions: string[];
};

export type DefinitionResult = {
  groups: DefinitionGroup[];
  sourceUrl: string;
  cnrtlUrl?: string;
};

type WikiResponse = {
  query?: {
    pages?: Record<string, { extract?: string }>;
    search?: { title: string }[];
  };
};

type WikiParseResponse = {
  parse?: { wikitext?: { "*": string } };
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

function definitionSection(
  section: string,
  language: Language,
): { label?: string; content: string } {
  const lines = section.split("\n");
  const start = lines.findIndex((line) => definitionHeadings[language].test(line.trim()));
  if (start < 0) return { content: section };
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index++) {
    const line = lines[index]?.trim() ?? "";
    if (/^===?\s*.*===?\s*$/.test(line)) {
      end = index;
      break;
    }
  }
  const label = lines[start].trim().replace(/^={2,}\s*|\s*={2,}$/g, "");
  return { label, content: lines.slice(start + 1, end).join("\n") };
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
  const { content } = definitionSection(languageSection(extract, language), language);
  const lines = content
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

const FR_PART_OF_SPEECH_LABELS: Record<string, string> = {
  nom: "Nom commun",
  verbe: "Verbe",
  adjectif: "Adjectif",
  adverbe: "Adverbe",
  pronom: "Pronom",
  préposition: "Préposition",
  conjonction: "Conjonction",
  interjection: "Interjection",
  déterminant: "Déterminant",
  numéral: "Numéral",
  particule: "Particule",
};

const FR_REGISTER_LABELS: Record<string, string> = {
  populaire: "Populaire",
  familier: "Familier",
  vieilli: "Vieilli",
  littéraire: "Littéraire",
  argot: "Argot",
  afrique: "Afrique",
  amérique: "Amérique",
  canada: "Canada",
  belgique: "Belgique",
  suisse: "Suisse",
  québec: "Québec",
};

function splitTopLevelParams(inner: string): string[] {
  const params: string[] = [];
  let depth = 0;
  let current = "";
  for (let index = 0; index < inner.length; index++) {
    const pair = inner.substring(index, index + 2);
    if (pair === "{{" || pair === "[[") {
      depth++;
      current += pair;
      index++;
      continue;
    }
    if ((pair === "}}" || pair === "]]") && depth > 0) {
      depth--;
      current += pair;
      index++;
      continue;
    }
    if (inner[index] === "|" && depth === 0) {
      params.push(current);
      current = "";
      continue;
    }
    current += inner[index];
  }
  params.push(current);
  return params;
}

function transformTemplates(
  text: string,
  transform: (name: string, params: string[]) => string,
): string {
  let result = "";
  let index = 0;
  while (index < text.length) {
    const start = text.indexOf("{{", index);
    if (start < 0) {
      result += text.slice(index);
      break;
    }
    result += text.slice(index, start);
    let depth = 1;
    let cursor = start + 2;
    while (cursor < text.length && depth > 0) {
      const pair = text.substring(cursor, cursor + 2);
      if (pair === "{{") {
        depth++;
        cursor += 2;
      } else if (pair === "}}") {
        depth--;
        cursor += 2;
      } else {
        cursor++;
      }
    }
    const params = splitTopLevelParams(text.slice(start + 2, cursor - 2));
    const name = (params.shift() ?? "").trim();
    result += transform(name, params);
    index = cursor;
  }
  return result;
}

function cleanFrDefinition(line: string) {
  const withoutMarker = line.replace(/^#+\s*/, "");
  const withLabels = transformTemplates(withoutMarker, (name) => {
    const label = FR_REGISTER_LABELS[name.toLowerCase()];
    return label ? `(${label})` : "";
  });
  return withLabels
    .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2")
    .replace(/\[\[([^\]]*)\]\]/g, "$1")
    .replace(/\[https?:\/\/[^\s\]]+\s+([^\]]*)\]/g, "$1")
    .replace(/\[https?:\/\/[^\]]*\]/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/'{2,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function frPartOfSpeechLabel(heading: string): string | null {
  const template = heading.match(/\{\{S\|([^}|]+)/);
  const key = (template ? template[1] : heading).trim().toLowerCase();
  return FR_PART_OF_SPEECH_LABELS[key] ?? null;
}

function isFrDefinitionLine(line: string) {
  if (!line.startsWith("#") || line.includes("{{exemple")) return false;
  const markerEnd = line.search(/[^#]/);
  if (markerEnd < 0) return false;
  const next = line[markerEnd];
  return next !== "*" && next !== ":" && next !== ";" && next !== "!";
}

export function parseFrDefinitions(wikitext: string): DefinitionGroup[] {
  const lines = wikitext.split("\n").map((line) => line.trim());
  const start = lines.findIndex((line) =>
    /^==\s*(\{\{langue\|fr\}\}|français)\s*==\s*$/i.test(line),
  );
  if (start < 0) return [];
  const groups: DefinitionGroup[] = [];
  let label: string | null = null;
  let definitions: string[] = [];
  const flush = () => {
    if (label && definitions.length > 0) {
      groups.push({ label, definitions: [...new Set(definitions)] });
    }
    label = null;
    definitions = [];
  };
  for (let index = start + 1; index < lines.length; index++) {
    const line = lines[index];
    if (/^==[^=]/.test(line)) break;
    const heading = line.match(/^(={3,})\s*(.*?)\s*\1\s*$/);
    if (heading) {
      flush();
      label = frPartOfSpeechLabel(heading[2]);
      continue;
    }
    if (label && isFrDefinitionLine(line)) {
      const cleaned = cleanFrDefinition(line);
      if (cleaned && !/ [,.]/.test(cleaned)) definitions.push(cleaned);
    }
  }
  flush();
  return groups;
}

async function fetchExtract(language: Language, title: string): Promise<string | undefined> {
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
  return Object.values(data.query?.pages ?? {})[0]?.extract;
}

async function fetchFrWikitext(title: string): Promise<string | undefined> {
  const params = new URLSearchParams({
    action: "parse",
    prop: "wikitext",
    page: title,
    format: "json",
    origin: "*",
  });
  const response = await fetch(`https://fr.wiktionary.org/w/api.php?${params}`);
  if (!response.ok) throw new Error(`Definition request failed: ${response.status}`);
  const data = (await response.json()) as WikiParseResponse;
  return data.parse?.wikitext?.["*"];
}

async function resolveTitle(language: Language, word: string): Promise<string | undefined> {
  const params = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: word,
    srlimit: "3",
    format: "json",
    origin: "*",
  });
  const response = await fetch(`https://${language}.wiktionary.org/w/api.php?${params}`);
  if (!response.ok) throw new Error(`Definition request failed: ${response.status}`);
  const data = (await response.json()) as WikiResponse;
  const target = normalize(word);
  return data.query?.search
    ?.map((entry) => entry.title)
    .find((title) => normalize(title) === target);
}

async function fetchGroups(
  language: Language,
  title: string,
): Promise<DefinitionGroup[] | undefined> {
  if (language === "fr") {
    const wikitext = await fetchFrWikitext(title);
    return wikitext === undefined ? undefined : parseFrDefinitions(wikitext);
  }
  const extract = await fetchExtract(language, title);
  if (extract === undefined) return undefined;
  const { label } = definitionSection(languageSection(extract, language), language);
  const definitions = parseDefinitions(extract, language);
  return definitions.length > 0 ? [{ label, definitions }] : [];
}

export async function fetchDefinition(language: Language, word: string): Promise<DefinitionResult> {
  const title = language === "de" ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  let resolvedTitle = title;
  let groups = await fetchGroups(language, title);
  if (!groups) {
    const match = await resolveTitle(language, word);
    if (match) {
      resolvedTitle = match;
      groups = await fetchGroups(language, match);
    }
  }
  const sourceUrl = `https://${language}.wiktionary.org/wiki/${encodeURIComponent(resolvedTitle)}`;
  const cnrtlUrl =
    language === "fr"
      ? `https://www.cnrtl.fr/definition/${encodeURIComponent(resolvedTitle)}`
      : undefined;
  return { groups: groups ?? [], sourceUrl, cnrtlUrl };
}
