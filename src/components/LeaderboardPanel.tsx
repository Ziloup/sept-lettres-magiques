import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import type { Language } from "@/lib/languages";
import {
  LEADERBOARD_CACHE_TTL_MS,
  fetchDailyEntries,
  getCachedDailyEntries,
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
  const [entries, setEntries] = useState<LeaderboardEntry[]>(() =>
    getCachedDailyEntries(language, date),
  );
  const [usingFallback, setUsingFallback] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const requestRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestRef.current += 1;
    };
  }, []);

  const syncScores = useCallback(
    async ({ force = false, post = false }: { force?: boolean; post?: boolean } = {}) => {
      const request = ++requestRef.current;
      const isCurrent = () => mountedRef.current && request === requestRef.current;
      const showShared = (sharedEntries: LeaderboardEntry[]) => {
        if (!isCurrent()) return;
        setEntries(sharedEntries);
        setUsingFallback(false);
      };
      const showFallback = () => {
        if (!isCurrent()) return;
        if (savedName) {
          saveLocalScore({ language, date, name: savedName, foundCount, hintsUsed });
        }
        setEntries(getDailyEntries(language, date));
        setUsingFallback(true);
      };

      showShared(getCachedDailyEntries(language, date));
      const postRequest =
        post && savedName
          ? postDailyScore({ language, date, name: savedName, foundCount, hintsUsed }).then(
              () => true,
              () => false,
            )
          : null;

      try {
        showShared(await fetchDailyEntries(language, date, { force }));
      } catch {
        showFallback();
      }

      if (!postRequest) return;
      if (!(await postRequest)) {
        showFallback();
        return;
      }
      try {
        showShared(await fetchDailyEntries(language, date));
      } catch {
        showFallback();
      }
    },
    [language, date, foundCount, hintsUsed, savedName],
  );

  const syncScoresRef = useRef(syncScores);

  useEffect(() => {
    syncScoresRef.current = syncScores;
  }, [syncScores]);

  useEffect(() => {
    void syncScores({ post: true });
    return () => {
      requestRef.current += 1;
    };
  }, [syncScores]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void syncScoresRef.current({ force: true });
    }, LEADERBOARD_CACHE_TTL_MS);
    return () => window.clearInterval(interval);
  }, []);

  const refreshScores = async () => {
    setIsRefreshing(true);
    await syncScores({ force: true });
    if (mountedRef.current) setIsRefreshing(false);
  };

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
      <div className="mt-1 flex items-start justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {t(language, usingFallback ? "databaseError" : "sharedScores")}
        </p>
        <button
          type="button"
          onClick={() => void refreshScores()}
          disabled={isRefreshing}
          className="shrink-0 text-xs font-semibold text-primary underline disabled:opacity-50"
        >
          {t(language, "refresh")}
        </button>
      </div>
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
