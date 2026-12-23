import { useMemo } from "react";
import { previousDates } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { LANGUAGE_CONFIG, type Language } from "@/lib/languages";
import { puzzleForLanguage } from "@/lib/puzzles";
import { readProgress } from "@/lib/progress";

type ArchivePanelProps = {
  language: Language;
  words: string[];
  today: string;
};

function CenterLetterText({ text, center }: { text: string; center: string }) {
  const normalizedCenter = center.toLowerCase();
  let hasHighlightedCenter = false;

  return (
    <>
      {Array.from(text).map((character, index) => {
        const isCenter = !hasHighlightedCenter && character.toLowerCase() === normalizedCenter;
        if (isCenter) hasHighlightedCenter = true;
        return (
          <span
            key={index}
            className={isCenter ? "archive-center-letter text-primary font-bold" : undefined}
          >
            {character}
          </span>
        );
      })}
    </>
  );
}

export function ArchivePanel({ language, words, today }: ArchivePanelProps) {
  const entries = useMemo(() => {
    return previousDates(today).flatMap((date) => {
      try {
        const puzzle = puzzleForLanguage(words, date, language);
        if (!puzzle.pangram) return [];
        return [{ date, puzzle }];
      } catch {
        return [];
      }
    });
  }, [language, words, today]);

  return (
    <section className="w-full rounded-2xl border bg-card p-4" aria-labelledby="archive-title">
      <h2 id="archive-title" className="font-display text-xl font-bold text-foreground">
        {t(language, "archiveTitle")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t(language, "previousDays")}</p>
      <div className="mt-3 divide-y divide-border">
        {entries.map(({ date, puzzle }) => {
          const progress = readProgress(language, date, puzzle);
          const letters = [puzzle.center, ...puzzle.outer].join(" · ");
          return (
            <div key={date} className="flex items-center justify-between gap-3 py-3 text-sm">
              <div>
                <time className="font-semibold text-foreground" dateTime={date}>
                  {new Intl.DateTimeFormat(LANGUAGE_CONFIG[language].locale, {
                    day: "numeric",
                    month: "short",
                  }).format(new Date(`${date}T12:00:00`))}
                </time>
                <p className="archive-letters mt-1 uppercase tracking-wide text-muted-foreground">
                  <CenterLetterText text={letters} center={puzzle.center} />
                </p>
              </div>
              <div className="text-right">
                <p className="archive-pangram font-bold uppercase text-foreground">
                  <CenterLetterText text={puzzle.pangram} center={puzzle.center} />
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t(language, "foundShort", { count: progress.found.length })}
                </p>
              </div>
            </div>
          );
        })}
        {entries.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">{t(language, "noArchive")}</p>
        )}
      </div>
    </section>
  );
}
