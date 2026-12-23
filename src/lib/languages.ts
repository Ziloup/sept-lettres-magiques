export const LANGUAGES = ["fr", "en", "de"] as const;

export type Language = (typeof LANGUAGES)[number];

export type LanguageConfig = {
  id: Language;
  flag: string;
  label: string;
  locale: string;
  dictionaryPath: string;
};

export const LANGUAGE_CONFIG: Record<Language, LanguageConfig> = {
  fr: {
    id: "fr",
    flag: "🇫🇷",
    label: "Français",
    locale: "fr-FR",
    dictionaryPath: "/mots.txt",
  },
  en: {
    id: "en",
    flag: "🇬🇧",
    label: "English",
    locale: "en-GB",
    dictionaryPath: "/words-en.txt",
  },
  de: {
    id: "de",
    flag: "🇩🇪",
    label: "Deutsch",
    locale: "de-DE",
    dictionaryPath: "/words-de.txt",
  },
};

export function isLanguage(value: string): value is Language {
  return LANGUAGES.includes(value as Language);
}
