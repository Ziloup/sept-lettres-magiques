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
    search?: { title: string }[];
  };
};

type WikiParseResponse = {
  parse?: { wikitext?: { "*": string } };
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

function cleanWikitext(text: string) {
  return text
    .replace(/<ref\b[^>]*>.*?<\/ref>/g, "")
    .replace(/<ref\b[^>]*\/>/g, "")
    .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2")
    .replace(/\[\[([^\]]*)\]\]/g, "$1")
    .replace(/\[https?:\/\/[^\s\]]+\s+([^\]]*)\]/g, "$1")
    .replace(/\[https?:\/\/[^\]]*\]/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/'{2,}/g, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isHashDefinitionLine(line: string) {
  if (!line.startsWith("#")) return false;
  if (line.includes("{{exemple") || line.includes("{{quote") || line.includes("{{RQ:")) {
    return false;
  }
  const markerEnd = line.search(/[^#]/);
  if (markerEnd < 0) return false;
  const next = line[markerEnd];
  return next !== "*" && next !== ":" && next !== ";" && next !== "!";
}

function fixDefinitionText(text: string) {
  return text.replace(/ \./g, ".");
}

function isUsableDefinition(text: string) {
  return text.length > 0 && !/ [,]/.test(text) && !/^\(.*\)$/.test(text);
}

type WikitextSection = { label: string; lines: string[] };

function wikitextSections(
  wikitext: string,
  chapterHeading: RegExp,
  partOfSpeechLabel: (heading: string) => string | null,
): WikitextSection[] {
  const lines = wikitext.split("\n").map((line) => line.trim());
  const start = lines.findIndex((line) => chapterHeading.test(line));
  if (start < 0) return [];
  const sections: WikitextSection[] = [];
  let current: WikitextSection | null = null;
  for (let index = start + 1; index < lines.length; index++) {
    const line = lines[index];
    if (/^==[^=]/.test(line)) break;
    const heading = line.match(/^(={3,})\s*(.*?)\s*\1\s*$/);
    if (heading) {
      const label = partOfSpeechLabel(heading[2]);
      current = label ? { label, lines: [] } : null;
      if (current) sections.push(current);
      continue;
    }
    current?.lines.push(line);
  }
  return sections;
}

function buildGroups(
  sections: WikitextSection[],
  cleanLine: (line: string) => string,
): DefinitionGroup[] {
  return sections
    .map((section) => ({
      label: section.label,
      definitions: [
        ...new Set(section.lines.map(cleanLine).map(fixDefinitionText).filter(isUsableDefinition)),
      ],
    }))
    .filter((group) => group.definitions.length > 0);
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

function frPartOfSpeechLabel(heading: string): string | null {
  const template = heading.match(/\{\{S\|([^}|]+)/);
  const key = (template ? template[1] : heading).trim().toLowerCase();
  return FR_PART_OF_SPEECH_LABELS[key] ?? null;
}

function cleanFrDefinition(line: string) {
  const withoutMarker = line.replace(/^#+\s*/, "");
  const withLabels = transformTemplates(withoutMarker, (name) => {
    const label = FR_REGISTER_LABELS[name.toLowerCase()];
    return label ? `(${label})` : "";
  });
  return cleanWikitext(withLabels);
}

export function parseFrDefinitions(wikitext: string): DefinitionGroup[] {
  const sections = wikitextSections(
    wikitext,
    /^==\s*(\{\{langue\|fr\}\}|français)\s*==\s*$/i,
    frPartOfSpeechLabel,
  ).map((section) => ({ ...section, lines: section.lines.filter(isHashDefinitionLine) }));
  return buildGroups(sections, cleanFrDefinition);
}

const EN_PART_OF_SPEECH_LABELS: Record<string, string> = {
  noun: "Noun",
  verb: "Verb",
  adjective: "Adjective",
  adverb: "Adverb",
  pronoun: "Pronoun",
  preposition: "Preposition",
  conjunction: "Conjunction",
  interjection: "Interjection",
  determiner: "Determiner",
  numeral: "Numeral",
  particle: "Particle",
};

function enPartOfSpeechLabel(heading: string): string | null {
  return EN_PART_OF_SPEECH_LABELS[heading.trim().toLowerCase()] ?? null;
}

function cleanEnDefinition(line: string) {
  const withoutMarker = line.replace(/^#+\s*/, "");
  const withLabels = transformTemplates(withoutMarker, (name, params) => {
    const lower = name.toLowerCase();
    if (lower === "qualifier" || lower === "label" || lower === "lbl" || lower === "lb") {
      const labels = params.filter(
        (param) => param.trim() && !param.includes("=") && param.trim() !== "en",
      );
      return labels.length > 0 ? `(${labels.join(", ")})` : "";
    }
    if (lower === "taxfmt") return params[0]?.trim() ?? "";
    if (lower === "ellipsis of") {
      const term = params[1]?.trim();
      const gloss = params
        .find((param) => param.startsWith("t="))
        ?.slice(2)
        .trim();
      if (!term) return "";
      return `Ellipsis of ${term}${gloss ? ` (${gloss})` : ""}`;
    }
    return "";
  });
  return cleanWikitext(withLabels);
}

export function parseEnDefinitions(wikitext: string): DefinitionGroup[] {
  const sections = wikitextSections(wikitext, /^==\s*English\s*==\s*$/i, enPartOfSpeechLabel).map(
    (section) => ({ ...section, lines: section.lines.filter(isHashDefinitionLine) }),
  );
  return buildGroups(sections, cleanEnDefinition);
}

const DE_PART_OF_SPEECH_LABELS: Record<string, string> = {
  substantiv: "Substantiv",
  verb: "Verb",
  adjektiv: "Adjektiv",
  adverb: "Adverb",
  pronomen: "Pronomen",
  präposition: "Präposition",
  konjunktion: "Konjunktion",
  interjektion: "Interjektion",
  artikel: "Artikel",
  zahlwort: "Zahlwort",
  partikel: "Partikel",
};

function dePartOfSpeechLabel(heading: string): string | null {
  const wordClass = heading.match(/\{\{Wortart\|([^}|]+)/);
  if (!wordClass) return null;
  const base = DE_PART_OF_SPEECH_LABELS[wordClass[1].trim().toLowerCase()];
  if (!base) return null;
  const genus = heading.match(/\{\{([nmf])\}\}/);
  return genus ? `${base} (${genus[1]})` : base;
}

function deDefinitionLines(lines: string[]): string[] {
  const result: string[] = [];
  let inDefinitions = false;
  for (const line of lines) {
    if (/^\{\{Bedeutungen\}\}/.test(line)) {
      inDefinitions = true;
      continue;
    }
    if (inDefinitions && /^\{\{[A-ZÄÖÜ]/.test(line)) {
      inDefinitions = false;
      continue;
    }
    if (inDefinitions && /^:\[\d+\]/.test(line)) result.push(line);
  }
  return result;
}

function cleanDeDefinition(line: string) {
  const withoutMarker = line.replace(/^:\[\d+\]\s*/, "");
  const withLabels = transformTemplates(withoutMarker, (name, params) => {
    if (name === "K") {
      const labels = params.filter((param) => param.trim() && !param.includes("="));
      return labels.length > 0 ? `(${labels.join(", ")})` : "";
    }
    return "";
  });
  return cleanWikitext(withLabels);
}

export function parseDeDefinitions(wikitext: string): DefinitionGroup[] {
  const sections = wikitextSections(
    wikitext,
    /^==.*\{\{Sprache\|Deutsch\}\}.*==\s*$/,
    dePartOfSpeechLabel,
  ).map((section) => ({ ...section, lines: deDefinitionLines(section.lines) }));
  return buildGroups(sections, cleanDeDefinition);
}

export function parseWikitextDefinitions(language: Language, wikitext: string): DefinitionGroup[] {
  if (language === "fr") return parseFrDefinitions(wikitext);
  if (language === "de") return parseDeDefinitions(wikitext);
  return parseEnDefinitions(wikitext);
}

async function fetchWikitext(language: Language, title: string): Promise<string | undefined> {
  const params = new URLSearchParams({
    action: "parse",
    prop: "wikitext",
    page: title,
    format: "json",
    origin: "*",
  });
  const response = await fetch(`https://${language}.wiktionary.org/w/api.php?${params}`);
  if (!response.ok) throw new Error(`Definition request failed: ${response.status}`);
  const data = (await response.json()) as WikiParseResponse;
  return data.parse?.wikitext?.["*"];
}

async function resolveTitleCandidates(
  language: Language,
  word: string,
  exclude?: string,
): Promise<string[]> {
  const params = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: word,
    srlimit: "5",
    format: "json",
    origin: "*",
  });
  const response = await fetch(`https://${language}.wiktionary.org/w/api.php?${params}`);
  if (!response.ok) throw new Error(`Definition request failed: ${response.status}`);
  const data = (await response.json()) as WikiResponse;
  const target = normalize(word);
  const skipped = exclude?.toLowerCase();
  return (data.query?.search ?? [])
    .map((entry) => entry.title)
    .filter((title) => title.toLowerCase() !== skipped)
    .filter((title) => normalize(title) === target);
}

async function fetchGroups(
  language: Language,
  title: string,
): Promise<DefinitionGroup[] | undefined> {
  const wikitext = await fetchWikitext(language, title);
  return wikitext === undefined ? undefined : parseWikitextDefinitions(language, wikitext);
}

export async function fetchDefinition(language: Language, word: string): Promise<DefinitionResult> {
  const title = language === "de" ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  let resolvedTitle = title;
  let groups = await fetchGroups(language, title);
  if (!groups || groups.length === 0) {
    for (const candidate of await resolveTitleCandidates(language, word, title)) {
      const candidateGroups = await fetchGroups(language, candidate);
      if (candidateGroups && candidateGroups.length > 0) {
        resolvedTitle = candidate;
        groups = candidateGroups;
        break;
      }
    }
  }
  const sourceUrl = `https://${language}.wiktionary.org/wiki/${encodeURIComponent(resolvedTitle)}`;
  const cnrtlUrl =
    language === "fr"
      ? `https://www.cnrtl.fr/definition/${encodeURIComponent(resolvedTitle)}`
      : undefined;
  return { groups: groups ?? [], sourceUrl, cnrtlUrl };
}
