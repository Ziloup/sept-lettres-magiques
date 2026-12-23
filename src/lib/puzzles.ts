import { LANGUAGE_CONFIG, type Language } from "./languages";
import { buildPuzzle, normalize, puzzleForDay, seedFromDate, type Puzzle } from "./wordwheel";

const dictionaryCache = new Map<Language, Promise<string[]>>();

export function loadDictionary(language: Language) {
  const cached = dictionaryCache.get(language);
  if (cached) return cached;

  const request = fetch(LANGUAGE_CONFIG[language].dictionaryPath)
    .then((response) => {
      if (!response.ok) throw new Error(`Dictionary request failed: ${response.status}`);
      return response.text();
    })
    .then((text) =>
      text
        .split("\n")
        .map((word) => word.trim())
        .filter(Boolean),
    );

  dictionaryCache.set(language, request);
  request.catch(() => dictionaryCache.delete(language));
  return request;
}

export function normalizeWord(word: string, language: Language) {
  if (language === "fr") return normalize(word);
  if (language === "de") return word.toLowerCase().replace(/[^a-zäöüß]/g, "");
  return word.toLowerCase().replace(/[^a-z]/g, "");
}

export function puzzleForLanguage(words: string[], date: string, language: Language): Puzzle {
  if (language === "fr") return puzzleForDay(words, date);
  return buildPuzzle(words, seedFromDate(`${language}:${date}`), false, {
    minSolutions: 10,
    maxSolutions: 80,
  });
}
