import { createFileRoute } from "@tanstack/react-router";
import { Archive, Check, Delete, Lightbulb, Moon, Shuffle, Sun, Users, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArchivePanel } from "@/components/ArchivePanel";
import { DefinitionDialog } from "@/components/DefinitionDialog";
import { LeaderboardPanel } from "@/components/LeaderboardPanel";
import { dateKey } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { isLanguage, LANGUAGES, LANGUAGE_CONFIG, type Language } from "@/lib/languages";
import { loadDictionary, normalizeWord, puzzleForLanguage } from "@/lib/puzzles";
import { readProgress, writeProgress, type Progress } from "@/lib/progress";
import { ringSegment } from "@/lib/ring";
import { hintFor, isValid, usedTiles, type Hint, type Puzzle } from "@/lib/wordwheel";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "La Roue des Mots — jeu quotidien" },
      {
        name: "description",
        content:
          "Trouvez un maximum de mots français avec 9 lettres. Une nouvelle roue chaque jour.",
      },
      { property: "og:title", content: "La Roue des Mots" },
      { property: "og:description", content: "Le jeu de lettres quotidien en français." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const INITIAL_ORDER = [0, 1, 2, 3, 4, 5, 6, 7];
const EMPTY_PROGRESS: Progress = { found: [], revealed: false, hintsUsed: 0 };
const SWIPE_IGNORE_SELECTOR =
  "button, input, textarea, select, a, section, form, [role='button'], [role='dialog'], [data-no-swipe]";
const PANGRAM_LETTER_STAGGER_MS = 70;
const PANGRAM_CELEBRATION_MS = 1000;
const FOUND_LETTER_MS = 300;
const RING_TOUR_MAX_STEP_MS = 100;
const RING_TOUR_DURATION_MS = 900;

type RingTour = { target: number; step: number };

function shuffled(order: number[]) {
  const next = [...order];
  for (let index = next.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    const value = next[index]!;
    next[index] = next[other]!;
    next[other] = value;
  }
  return next;
}

function wheelPosition(index: number) {
  const angle = (index / 8) * 2 * Math.PI - Math.PI / 2;
  return {
    left: `${50 + 36 * Math.cos(angle)}%`,
    top: `${50 + 36 * Math.sin(angle)}%`,
  };
}

function PangramWord({ word }: { word: string }) {
  const letters = Array.from(word);

  return (
    <>
      {letters.map((letter, index) => (
        <span
          key={index}
          className="pangram-letter"
          style={{ animationDelay: `${index * PANGRAM_LETTER_STAGGER_MS}ms` }}
        >
          {letter}
        </span>
      ))}
      <span
        className="pangram-star"
        aria-hidden="true"
        style={{ animationDelay: `${letters.length * PANGRAM_LETTER_STAGGER_MS}ms` }}
      >
        ★
      </span>
    </>
  );
}

function ProgressRing({
  total,
  found,
  highlight,
}: {
  total: number;
  found: number;
  highlight: number | null;
}) {
  const segments = Math.max(total, 1);
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute"
      style={{ inset: "-20px", width: "calc(100% + 40px)", height: "calc(100% + 40px)" }}
      viewBox="0 0 100 100"
    >
      {Array.from({ length: segments }, (_, index) => {
        const isFound = index < found;
        return (
          <path
            key={index}
            d={ringSegment(index, segments)}
            fill="none"
            stroke={isFound ? "var(--accent)" : "var(--muted)"}
            strokeOpacity={isFound ? 0.78 : 0.35}
            strokeWidth="2"
            strokeLinecap="round"
            className={isFound ? "progress-segment progress-segment-found" : "progress-segment"}
          />
        );
      })}
      {highlight !== null && highlight >= 0 && highlight < segments && (
        <path
          key="ring-tour-highlight"
          d={ringSegment(highlight, segments)}
          fill="none"
          stroke="oklch(1 0 0)"
          strokeOpacity={1}
          strokeWidth="3"
          strokeLinecap="round"
          className="progress-segment-tour"
        />
      )}
    </svg>
  );
}

export function Index() {
  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window === "undefined") return "fr";
    const saved = localStorage.getItem("roue:language");
    return saved && isLanguage(saved) ? saved : "fr";
  });
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [today] = useState(() => dateKey());
  const [words, setWords] = useState<string[]>([]);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS);
  const [input, setInput] = useState("");
  const [picks, setPicks] = useState<number[]>([]);
  const [message, setMessage] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [hint, setHint] = useState<Hint | null>(null);
  const [hintN, setHintN] = useState(0);
  const [hintLetterCount, setHintLetterCount] = useState(0);
  const [bad, setBad] = useState(false);
  const [order, setOrder] = useState(INITIAL_ORDER);
  const [shuffleKey, setShuffleKey] = useState(0);
  const [isShuffling, setIsShuffling] = useState(false);
  const [pangramCelebration, setPangramCelebration] = useState(false);
  const [foundAnim, setFoundAnim] = useState<{ sequence: number[]; step: number } | null>(null);
  const [ringTour, setRingTour] = useState<RingTour | null>(null);
  const [press, setPress] = useState<number | null>(null);
  const [panel, setPanel] = useState<"archive" | "scores" | null>(null);
  const [definitionWord, setDefinitionWord] = useState<{
    word: string;
    showWord: boolean;
  } | null>(null);
  const shuffleTimer = useRef<number | undefined>(undefined);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("roue:theme");
    const initial =
      saved === "dark" || saved === "light"
        ? saved
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    setTheme(initial);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("roue:theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset["language"] = language;
    localStorage.setItem("roue:language", language);
    document.title = t(language, "title");
  }, [language]);

  useEffect(() => {
    let active = true;
    if (shuffleTimer.current) window.clearTimeout(shuffleTimer.current);
    setPuzzle(null);
    setWords([]);
    setProgress(EMPTY_PROGRESS);
    setInput("");
    setPicks([]);
    setMessage("");
    setShowAll(false);
    setHint(null);
    setHintN(0);
    setHintLetterCount(0);
    setBad(false);
    setOrder(INITIAL_ORDER);
    setIsShuffling(false);
    setPangramCelebration(false);
    setFoundAnim(null);
    setRingTour(null);
    setPress(null);
    setPanel(null);
    setDefinitionWord(null);

    loadDictionary(language)
      .then((loadedWords) => {
        if (!active) return;
        const nextPuzzle = puzzleForLanguage(loadedWords, today, language);
        setWords(loadedWords);
        setPuzzle(nextPuzzle);
        setProgress(readProgress(language, today, nextPuzzle));
      })
      .catch(() => {
        if (active) setMessage(t(language, "definitionError"));
      });

    return () => {
      active = false;
    };
  }, [language, today]);

  useEffect(() => {
    if (puzzle) writeProgress(language, today, puzzle, progress);
  }, [language, today, puzzle, progress]);

  useEffect(() => {
    if (!pangramCelebration) return;
    const timer = window.setTimeout(() => setPangramCelebration(false), PANGRAM_CELEBRATION_MS);
    return () => window.clearTimeout(timer);
  }, [pangramCelebration]);

  useEffect(() => {
    if (!foundAnim) return;
    const timer = window.setTimeout(() => {
      setFoundAnim((current) => {
        if (!current) return null;
        if (current.step + 1 >= current.sequence.length) return null;
        return { ...current, step: current.step + 1 };
      });
    }, FOUND_LETTER_MS);
    return () => window.clearTimeout(timer);
  }, [foundAnim]);

  useEffect(() => {
    if (!ringTour) return;
    if (ringTour.step < 0) {
      if (foundAnim) return;
      setRingTour((current) =>
        current && current.step < 0 && !foundAnim ? { ...current, step: 0 } : current,
      );
      return;
    }
    const stepDuration = Math.min(
      RING_TOUR_MAX_STEP_MS,
      RING_TOUR_DURATION_MS / (ringTour.target + 1),
    );
    const timer = window.setTimeout(() => {
      setRingTour((current) => {
        if (!current || current.step < 0) return current;
        if (current.step >= current.target) return null;
        return { ...current, step: current.step + 1 };
      });
    }, stepDuration);
    return () => window.clearTimeout(timer);
  }, [foundAnim, ringTour]);

  useEffect(
    () => () => {
      if (shuffleTimer.current) window.clearTimeout(shuffleTimer.current);
    },
    [],
  );

  const found = progress.found;
  const revealed = progress.revealed;
  const solutions = useMemo(() => new Set(puzzle?.solutions ?? []), [puzzle]);
  const tiles = puzzle ? [puzzle.center, ...puzzle.outer] : [];
  const normalizedInput = normalizeWord(input, language);
  const tapped =
    picks.length === normalizedInput.length &&
    picks.every((tileIndex, index) => tiles[tileIndex] === normalizedInput[index]);
  const used = tapped
    ? tiles.map((_, index) => picks.includes(index))
    : usedTiles(normalizedInput, tiles);
  const wordsToShow = puzzle ? (revealed ? puzzle.solutions : found) : [];
  const shown = [...wordsToShow].sort((a, b) =>
    a.localeCompare(b, LANGUAGE_CONFIG[language].locale),
  );
  const hasMore = shown.length > 8;
  const hintPattern = hint
    ? Array.from(hint.word)
        .map((letter, index) => (index < hintLetterCount ? letter : "_"))
        .join("")
        .toUpperCase()
    : "";

  const submit = () => {
    if (!puzzle || revealed) return;
    const word = normalizeWord(input, language);
    let sequence: number[] = [];
    if (tapped && picks.length === word.length) {
      sequence = [...picks];
    } else {
      const remaining = tiles.map((_, index) => index);
      for (const letter of word) {
        const position = remaining.findIndex((tileIndex) => tiles[tileIndex] === letter);
        if (position >= 0) {
          sequence.push(remaining[position]!);
          remaining.splice(position, 1);
        }
      }
    }
    setInput("");
    setPicks([]);
    setBad(true);
    if (word.length < 4) return setMessage(t(language, "minLetters"));
    if (!word.includes(puzzle.center))
      return setMessage(t(language, "centerRequired", { letter: puzzle.center.toUpperCase() }));
    if (!isValid(word, puzzle.center, puzzle.pangram)) return setMessage(t(language, "tileOnce"));
    if (found.includes(word)) return setMessage(t(language, "alreadyFound"));
    if (!solutions.has(word)) return setMessage(t(language, "unknownWord"));

    setBad(false);
    if (hint && word.startsWith(hint.prefix) && word.length === hint.length) {
      setHint(null);
      setHintLetterCount(0);
    }
    const previousCount = found.length;
    setProgress((current) => ({ ...current, found: [word, ...current.found] }));
    setFoundAnim(sequence.length > 0 ? { sequence, step: 0 } : null);
    setRingTour({
      target: previousCount,
      step: sequence.length > 0 ? -1 : 0,
    });
    const isPangram = word === puzzle.pangram;
    if (isPangram) setPangramCelebration(true);
    setMessage(t(language, isPangram ? "superWordFound" : "bravo"));
  };

  const deleteLast = () => {
    setInput((current) => current.slice(0, -1));
    setPicks((current) => current.slice(0, -1));
    setMessage("");
  };

  const pressTile = (tileId: number) => setPress(tileId);

  const releasePress = () => setPress(null);

  const tileVisual = (tileId: number) => {
    const lit =
      foundAnim !== null && foundAnim.sequence.slice(0, foundAnim.step + 1).includes(tileId);
    const pulsing = foundAnim !== null && foundAnim.sequence[foundAnim.step] === tileId;
    const pressed = press === tileId;
    return { active: lit || pressed, lit, pressed, pulsing };
  };
  const centerVisual = tileVisual(0);

  const showHint = () => {
    if (hint) {
      setHint(null);
      setHintLetterCount(0);
      return;
    }
    const nextHint = hintFor(puzzle.solutions, found, hintN);
    setHint(nextHint);
    setHintLetterCount(nextHint?.prefix.length ?? 0);
    if (nextHint) {
      setProgress((current) => ({
        ...current,
        hintsUsed: current.hintsUsed + 1,
      }));
    }
    setHintN(hintN + 1);
  };

  const tap = (tileIndex: number) => {
    const tile = tiles[tileIndex];
    if (!tile) return;
    setPicks((current) => [...(tapped ? current : []), tileIndex]);
    setInput((current) => current + tile);
    setMessage("");
  };

  const shuffle = () => {
    if (isShuffling || !puzzle) return;
    setIsShuffling(true);
    setOrder((current) => shuffled(current));
    setShuffleKey((current) => current + 1);
    shuffleTimer.current = window.setTimeout(() => setIsShuffling(false), 700);
  };

  const actionsRef = useRef({ submit, deleteLast });
  useEffect(() => {
    actionsRef.current = { submit, deleteLast };
  });

  useEffect(() => {
    if (!puzzle || revealed || definitionWord || panel) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select")) return;
      if (event.key === "Enter") {
        event.preventDefault();
        actionsRef.current.submit();
      } else if (event.key === "Backspace") {
        event.preventDefault();
        actionsRef.current.deleteLast();
      } else if (event.key.length === 1 && /\p{L}/u.test(event.key)) {
        setInput((current) => current + event.key);
        setMessage("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [puzzle, revealed, definitionWord, panel]);

  const renderWord = (word: string) => {
    if (!puzzle) return null;
    const isPangram = word === puzzle.pangram;
    return (
      <button
        key={word}
        type="button"
        onClick={() => setDefinitionWord({ word, showWord: true })}
        aria-label={t(language, "openDefinition", { word })}
        className={`rounded-full px-3 py-1 text-sm uppercase tracking-wide ${
          found.includes(word)
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-muted-foreground"
        } ${isPangram ? "archive-pangram ring-2 ring-accent font-bold" : ""} ${
          isPangram && pangramCelebration ? "pangram-celebration" : ""
        }`}
      >
        {isPangram && pangramCelebration ? <PangramWord word={word} /> : word}
      </button>
    );
  };

  const onTouchStart = (event: React.TouchEvent) => {
    const target = event.target as HTMLElement | null;
    const touch = event.touches[0];
    if (event.touches.length !== 1 || !touch || target?.closest(SWIPE_IGNORE_SELECTOR)) {
      swipeStart.current = null;
      return;
    }
    swipeStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const onTouchEnd = (event: React.TouchEvent) => {
    const start = swipeStart.current;
    const touch = event.changedTouches[0];
    swipeStart.current = null;
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 50 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) return;

    const currentIndex = LANGUAGES.indexOf(language);
    const direction = deltaX < 0 ? 1 : -1;
    const nextIndex = (currentIndex + direction + LANGUAGES.length) % LANGUAGES.length;
    setLanguage(LANGUAGES[nextIndex]!);
  };

  const onTouchCancel = () => {
    swipeStart.current = null;
  };

  return (
    <div
      data-language={language}
      className="game-root mx-auto min-h-[100dvh] w-full max-w-2xl bg-background text-foreground"
    >
      <div
        key={language}
        className="language-screen mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center gap-3 px-4 py-5"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchCancel}
      >
        <header className="game-header grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2">
          <div
            className="game-language-options flex rounded-full border bg-card p-0"
            aria-label={t(language, "language")}
          >
            {LANGUAGES.map((item) => (
              <button
                key={item}
                type="button"
                aria-label={LANGUAGE_CONFIG[item].label}
                aria-pressed={language === item}
                onClick={() => setLanguage(item)}
                className={`game-language-button flex h-10 w-10 items-center justify-center rounded-full text-xl leading-none transition-colors ${
                  language === item ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                }`}
              >
                {LANGUAGE_CONFIG[item].flag}
              </button>
            ))}
          </div>
          <div className="game-title-block min-w-0 text-center">
            <h1 className="game-title font-display text-3xl font-bold text-foreground sm:text-4xl">
              {t(language, "title")}
            </h1>
            <p className="game-date text-sm text-muted-foreground">
              {new Intl.DateTimeFormat(LANGUAGE_CONFIG[language].locale, {
                weekday: "long",
                day: "numeric",
                month: "long",
              }).format(new Date())}
            </p>
          </div>
          <div className="game-header-controls flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={t(language, theme === "dark" ? "lightMode" : "darkMode")}
              className="game-theme-button flex h-10 w-10 items-center justify-center rounded-full border bg-card p-0 text-foreground"
            >
              {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <nav
              className="game-nav flex items-center gap-1"
              aria-label={`${t(language, "archive")} / ${t(language, "dailyScores")}`}
            >
              <button
                type="button"
                onClick={() => setPanel(panel === "archive" ? null : "archive")}
                aria-pressed={panel === "archive"}
                aria-label={t(language, "archive")}
                title={t(language, "archive")}
                className="game-nav-button flex h-10 w-10 items-center justify-center rounded-full border bg-card"
              >
                <Archive className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setPanel(panel === "scores" ? null : "scores")}
                aria-pressed={panel === "scores"}
                aria-label={t(language, "dailyScores")}
                title={t(language, "dailyScores")}
                className="game-nav-button flex h-10 w-10 items-center justify-center rounded-full border bg-card"
              >
                <Users className="h-5 w-5" />
              </button>
            </nav>
          </div>
        </header>

        {panel && puzzle && (
          <div
            className="panel-overlay"
            role="presentation"
            data-no-swipe
            onClick={() => setPanel(null)}
          >
            <div
              className="panel-dialog"
              role="dialog"
              aria-modal="true"
              aria-label={t(language, panel === "archive" ? "archiveTitle" : "dailyScores")}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="panel-close-row">
                <button
                  type="button"
                  onClick={() => setPanel(null)}
                  aria-label={t(language, "close")}
                  autoFocus
                  className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {panel === "archive" ? (
                <ArchivePanel language={language} words={words} today={today} />
              ) : (
                <LeaderboardPanel
                  language={language}
                  date={today}
                  foundCount={found.length}
                  hintsUsed={progress.hintsUsed}
                />
              )}
            </div>
          </div>
        )}

        {!puzzle ? (
          <main className="flex flex-1 items-center justify-center text-muted-foreground">
            {message || t(language, "loading")}
          </main>
        ) : (
          <main className="game-layout flex w-full flex-1 flex-col items-center gap-3">
            <section className="game-words w-full rounded-2xl border bg-card p-3 sm:p-4">
              <div className="game-words-header mb-2 flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">
                  {t(language, "foundCount", {
                    found: found.length,
                    total: puzzle.solutions.length,
                  })}
                </span>
                {hasMore && (
                  <button
                    type="button"
                    onClick={() => setShowAll(!showAll)}
                    aria-expanded={showAll}
                    aria-controls="found-words-list"
                    className="text-sm text-primary underline"
                  >
                    {showAll
                      ? t(language, "hide")
                      : t(language, "showAll", { count: shown.length - 8 })}
                  </button>
                )}
              </div>
              <div
                id="found-words-list"
                data-no-swipe
                className={`found-words-list flex flex-wrap gap-2 overflow-y-auto ${
                  showAll ? "found-words-list-expanded" : ""
                }`}
              >
                {shown.length ? (
                  shown.map(renderWord)
                ) : (
                  <span className="text-sm text-muted-foreground">{t(language, "noWords")}</span>
                )}
              </div>
            </section>

            <div className="game-controls flex w-full items-center justify-between gap-2">
              {!revealed ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm(t(language, "confirmReveal"))) return;
                    setProgress((current) => ({ ...current, revealed: true }));
                    setShowAll(true);
                  }}
                  className="ml-auto text-sm text-muted-foreground underline"
                >
                  {t(language, "reveal")}
                </button>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t(language, "superWord", { word: puzzle.pangram.toUpperCase() })} —{" "}
                  {t(language, "nextDay")}
                </p>
              )}
            </div>
            {hint && !revealed && (
              <div className="game-hint flex flex-wrap items-center justify-center gap-2 text-foreground">
                <button
                  type="button"
                  onClick={() =>
                    setHintLetterCount((current) => Math.min(current + 1, hint.word.length))
                  }
                  disabled={hintLetterCount >= hint.word.length}
                  aria-label={t(language, "revealHintLetter")}
                  className="flex min-h-12 min-w-12 items-center justify-center rounded-xl bg-secondary px-3 py-2 text-[clamp(1.25rem,6.5vw,1.75rem)] font-bold text-secondary-foreground shadow-sm disabled:opacity-40"
                >
                  +
                </button>
                <p
                  className="flex min-h-12 items-center justify-center rounded-xl bg-secondary px-3 py-2 font-mono text-[clamp(1.25rem,6.5vw,1.75rem)] font-bold tracking-[0.12em] text-secondary-foreground shadow-sm"
                  aria-label={t(language, "hintPattern", {
                    length: hint.length,
                    pattern: hintPattern,
                  })}
                >
                  {hintPattern}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setProgress((current) => ({
                      ...current,
                      hintsUsed: current.hintsUsed + 3,
                    }));
                    setDefinitionWord({ word: hint.word, showWord: false });
                  }}
                  aria-label={t(language, "showHintDefinition")}
                  className="flex min-h-12 min-w-12 items-center justify-center rounded-xl bg-secondary px-3 py-2 text-[clamp(1.25rem,6.5vw,1.75rem)] font-bold text-secondary-foreground shadow-sm"
                >
                  ?
                </button>
              </div>
            )}

            <div className="game-wheel flex w-full flex-1 flex-col items-center justify-end gap-2 py-3">
              <div className="game-wheel-input" aria-live="polite">
                {input ? input.toUpperCase() : "\u00a0"}
              </div>
              <div className="game-wheel-face relative my-5 aspect-square w-[min(22rem,88vw,48dvh)] touch-manipulation select-none">
                <ProgressRing
                  total={puzzle.solutions.length}
                  found={ringTour ? ringTour.target : found.length}
                  highlight={ringTour && ringTour.step >= 0 ? ringTour.step : null}
                />
                {order.map((tileIndex, index) => {
                  const tile = puzzle.outer[tileIndex];
                  if (!tile) return null;
                  const tileId = tileIndex + 1;
                  const visual = tileVisual(tileId);
                  return (
                    <div
                      key={tileIndex}
                      className="absolute flex h-[28%] w-[28%] -translate-x-1/2 -translate-y-1/2 items-center justify-center transition-[left,top] duration-500"
                      style={wheelPosition(index)}
                    >
                      <button
                        key={`${tileIndex}-${shuffleKey}`}
                        type="button"
                        disabled={used[tileId] || isShuffling}
                        onClick={() => tap(tileId)}
                        onPointerDown={() => pressTile(tileId)}
                        onPointerUp={releasePress}
                        onPointerLeave={releasePress}
                        onPointerCancel={releasePress}
                        style={{ animationDelay: `${index * 35}ms` }}
                        className={
                          "h-full w-full rounded-full text-[clamp(1.25rem,6.5vw,1.75rem)] font-bold uppercase shadow transition-transform duration-300 hover:scale-105 " +
                          (visual.lit
                            ? "bg-white text-black"
                            : visual.pressed
                              ? "tile-press text-black"
                              : "bg-secondary text-secondary-foreground") +
                          (visual.pulsing ? " tile-found-pulse" : "") +
                          (visual.active ? "" : " disabled:opacity-40 disabled:hover:scale-100") +
                          (isShuffling ? " tile-reel" : "")
                        }
                      >
                        {tile}
                      </button>
                    </div>
                  );
                })}
                <div className="absolute left-1/2 top-1/2 flex h-[40%] w-[40%] -translate-x-1/2 -translate-y-1/2 items-center justify-center">
                  <button
                    type="button"
                    disabled={used[0] || isShuffling}
                    onClick={() => tap(0)}
                    onPointerDown={() => pressTile(0)}
                    onPointerUp={releasePress}
                    onPointerLeave={releasePress}
                    onPointerCancel={releasePress}
                    className={
                      "h-full w-full rounded-full text-[clamp(1.75rem,8vw,2.25rem)] font-bold uppercase shadow-lg transition-transform duration-300 " +
                      (centerVisual.lit
                        ? "bg-white text-black"
                        : centerVisual.pressed
                          ? "tile-press text-black"
                          : "bg-primary text-primary-foreground") +
                      (centerVisual.pulsing ? " tile-found-pulse" : "") +
                      (centerVisual.active ? "" : " disabled:opacity-60")
                    }
                  >
                    {puzzle.center}
                  </button>
                </div>
                {!revealed && (
                  <button
                    type="button"
                    onClick={showHint}
                    aria-label={t(language, "hint")}
                    className="absolute -left-4 -top-5 flex h-14 w-14 items-center justify-center rounded-full border bg-card text-foreground"
                  >
                    <Lightbulb className="h-6 w-6" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={shuffle}
                  disabled={isShuffling}
                  aria-label={t(language, "shuffle")}
                  className="absolute -right-4 -top-5 flex h-14 w-14 items-center justify-center rounded-full border bg-card text-foreground disabled:opacity-50"
                >
                  <Shuffle className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={deleteLast}
                  disabled={revealed}
                  aria-label={t(language, "clear")}
                  className="absolute -bottom-5 -left-4 flex h-14 w-14 items-center justify-center rounded-full border bg-card text-foreground disabled:opacity-50"
                >
                  <Delete className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={submit}
                  disabled={revealed}
                  aria-label={t(language, "submit")}
                  className="absolute -bottom-5 -right-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
                >
                  <Check className="h-6 w-6" />
                </button>
              </div>
            </div>
            {message ? (
              <p
                role="status"
                aria-live="assertive"
                className={`game-message rounded-full px-5 py-2 text-base font-bold shadow ${
                  bad
                    ? "bg-destructive text-destructive-foreground"
                    : "bg-primary text-primary-foreground"
                }`}
              >
                {message}
              </p>
            ) : (
              <p className="game-message game-message-placeholder h-10 shrink-0" />
            )}
          </main>
        )}
      </div>
      {definitionWord && puzzle && (
        <DefinitionDialog
          language={language}
          word={definitionWord.word}
          showWord={definitionWord.showWord}
          onClose={() => setDefinitionWord(null)}
        />
      )}
    </div>
  );
}
