import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import type { Language } from "@/lib/languages";
import {
  fetchDailyEntries,
  getDailyEntries,
  getPlayerName,
  postDailyScore,
  saveDailyScore as saveLocalScore,
  setPlayerName,
  type LeaderboardEntry,
} from "@/lib/leaderboard";

type LeaderboardPanelProps = {
  language: Language;
  date: string;
  foundCount: number;
  hintsUsed: number;
};

export function LeaderboardPanel({ language, date, foundCount, hintsUsed }: LeaderboardPanelProps) {
  const [savedName, setSavedName] = useState(() => getPlayerName());
  const [nameInput, setNameInput] = useState(() => getPlayerName());
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [usingFallback, setUsingFallback] = useState(false);

  useEffect(() => {
    let active = true;

    const syncScores = async () => {
      try {
        if (savedName) {
          await postDailyScore({ language, date, name: savedName, foundCount, hintsUsed });
        }
        const sharedEntries = await fetchDailyEntries(language, date);
        if (!active) return;
        setEntries(sharedEntries);
        setUsingFallback(false);
      } catch {
        if (!active) return;
        if (savedName) {
          saveLocalScore({ language, date, name: savedName, foundCount, hintsUsed });
        }
        setEntries(getDailyEntries(language, date));
        setUsingFallback(true);
      }
    };

    void syncScores();
    return () => {
      active = false;
    };
  }, [language, date, foundCount, hintsUsed, savedName]);

  const saveName = (event: React.FormEvent) => {
    event.preventDefault();
    const name = nameInput.trim();
    if (!name) return;
    setPlayerName(name);
    setSavedName(name);
  };

  return (
    <section className="w-full rounded-2xl border bg-card p-4" aria-labelledby="scores-title">
      <h2 id="scores-title" className="font-display text-xl font-bold text-foreground">
        {t(language, "dailyScores")}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {t(language, usingFallback ? "databaseError" : "sharedScores")}
      </p>
      <form onSubmit={saveName} className="mt-3 flex gap-2">
        <input
          value={nameInput}
          onChange={(event) => setNameInput(event.target.value)}
          placeholder={t(language, "namePlaceholder")}
          aria-label={t(language, "name")}
          maxLength={40}
          className="min-w-0 flex-1 rounded-full border bg-background px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-full border px-3 py-2 text-sm font-semibold">
          {t(language, "saveName")}
        </button>
      </form>
      <div className="mt-3">
        {entries.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">{t(language, "noScores")}</p>
        ) : (
          <ol className="divide-y divide-border">
            {entries.map((entry, index) => (
              <li
                key={entry.playerId}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="text-muted-foreground">{index + 1}.</span>
                <span className="flex-1 font-semibold text-foreground">
                  {entry.name}
                  {entry.name === savedName && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      ({t(language, "you")})
                    </span>
                  )}
                </span>
                <span className="text-right font-bold text-primary">
                  {entry.foundCount}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    ·{" "}
                    {t(language, entry.hintsUsed === 1 ? "hintOne" : "hintMany", {
                      count: entry.hintsUsed,
                    })}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
