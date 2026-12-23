import { createFileRoute } from "@tanstack/react-router";
import { Shuffle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { hintFor, isValid, normalize, puzzleForDay, usedTiles, type Puzzle } from "@/lib/wordwheel";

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

const today = () => new Date().toLocaleDateString("fr-CA");

function Index() {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [date, setDate] = useState("");
  const [found, setFound] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [picks, setPicks] = useState<number[]>([]); // tile indices tapped, in order (0 = centre)
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [bad, setBad] = useState(false);
  const [hint, setHint] = useState<{ prefix: string; length: number } | null>(null);
  const [hintN, setHintN] = useState(0);
  const [order, setOrder] = useState([0, 1, 2, 3, 4, 5, 6, 7]); // display slot -> outer tile index

  useEffect(() => {
    const d = today();
    setDate(d);
    fetch("/mots.txt")
      .then((r) => r.text())
      .then((t) => {
        const p = puzzleForDay(t.split("\n"), d);
        setPuzzle(p);
        // Key by the puzzle itself so progress from an older wheel (same day) never leaks in.
        const saved = JSON.parse(
          localStorage.getItem(`roue-${d}-${p.center}-${p.pangram}`) ?? "{}",
        ) as { found?: string[]; revealed?: boolean };
        setFound(saved.found ?? []);
        setRevealed(saved.revealed ?? false);
      });
  }, []);

  useEffect(() => {
    if (date && puzzle)
      localStorage.setItem(
        `roue-${date}-${puzzle.center}-${puzzle.pangram}`,
        JSON.stringify({ found, revealed }),
      );
  }, [found, revealed, date, puzzle]);

  const solSet = useMemo(() => new Set(puzzle?.solutions), [puzzle]);

  if (!puzzle)
    return (
      <main className="flex min-h-screen items-center justify-center text-muted-foreground">
        Préparation de la roue…
      </main>
    );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = normalize(input);
    setInput("");
    setPicks([]);
    if (revealed) return;
    setBad(true);
    if (w.length < 4) return setMsg("Au moins 4 lettres");
    if (!w.includes(puzzle.center))
      return setMsg(`Il faut la lettre ${puzzle.center.toUpperCase()}`);
    if (!isValid(w, puzzle.center, puzzle.pangram))
      return setMsg("Chaque lettre de la roue une seule fois");
    if (found.includes(w)) return setMsg("Déjà trouvé");
    if (!solSet.has(w)) return setMsg("Mot inconnu");
    setBad(false);
    if (hint && w.startsWith(hint.prefix) && w.length === hint.length) setHint(null);
    setFound([w, ...found]);
    setMsg(w.length === 9 ? "🎉 Le super mot !" : "Bravo !");
  };

  const tiles = [puzzle.center, ...puzzle.outer];
  const tapped = picks.length === input.length && picks.every((k, j) => tiles[k] === input[j]);
  const used = tapped ? tiles.map((_, k) => picks.includes(k)) : usedTiles(normalize(input), tiles);
  const tap = (k: number) => {
    setPicks([...(tapped ? picks : []), k]);
    setInput(input + tiles[k]);
    setMsg("");
  };
  const shuffle = () => setOrder([...order].sort(() => Math.random() - 0.5));
  const shown = revealed ? puzzle.solutions : found;
  const recent = shown.slice(0, 8);
  const rest = shown.slice(8);
  const pos = (i: number) => {
    const a = (i / 8) * 2 * Math.PI - Math.PI / 2;
    return { left: `${50 + 36 * Math.cos(a)}%`, top: `${50 + 36 * Math.sin(a)}%` };
  };
  const Word = ({ w }: { w: string }) => (
    <span
      className={`rounded-full px-3 py-1 text-sm uppercase tracking-wide ${found.includes(w) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"} ${new Set(w).size === 9 ? "ring-2 ring-accent font-bold" : ""}`}
    >
      {w}
    </span>
  );

  return (
    <main className="fixed inset-0 mx-auto flex h-[100dvh] max-w-xl touch-manipulation flex-col items-center gap-3 overflow-hidden overscroll-none px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:py-6">
      <header className="text-center">
        <h1 className="font-display text-3xl font-bold sm:text-4xl text-foreground">
          La Roue des Mots
        </h1>
        <p className="text-sm text-muted-foreground">
          {new Date().toLocaleDateString("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
      </header>

      <section className="w-full rounded-2xl border bg-card p-3 sm:p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-semibold text-foreground">
            {found.length}/{puzzle.solutions.length} mots trouvés
          </span>
          {rest.length > 0 && (
            <button onClick={() => setOpen(!open)} className="text-sm text-primary underline">
              {open ? "Masquer" : `Voir tout (+${rest.length})`}
            </button>
          )}
        </div>
        <div className="flex max-h-[4.75rem] flex-wrap gap-2 overflow-hidden">
          {recent.length ? (
            recent.map((w) => <Word key={w} w={w} />)
          ) : (
            <span className="text-sm text-muted-foreground">Aucun mot pour l'instant</span>
          )}
        </div>
        {open && (
          <div className="mt-2 flex max-h-[30dvh] flex-wrap gap-2 overflow-y-auto border-t pt-2">
            {rest.map((w) => (
              <Word key={w} w={w} />
            ))}
          </div>
        )}
      </section>

      <div className="flex w-full items-center justify-between gap-2">
        {!revealed ? (
          <>
            <button
              onClick={() => {
                if (hint) return setHint(null);
                setHint(hintFor(puzzle.solutions, found, hintN));
                setHintN(hintN + 1);
              }}
              className="rounded-full border px-4 py-2 text-sm font-semibold text-foreground"
            >
              💡 Indice
            </button>
            <button
              onClick={() =>
                confirm("Révéler toutes les solutions ?") && (setRevealed(true), setOpen(true))
              }
              className="text-sm text-muted-foreground underline"
            >
              Révéler les solutions
            </button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Super mot : <strong className="uppercase text-foreground">{puzzle.pangram}</strong> —
            nouvelle roue demain !
          </p>
        )}
      </div>
      {hint && !revealed && (
        <p className="text-sm text-foreground">
          Un mot de <strong>{hint.length}</strong> lettres commence par{" "}
          <strong className="uppercase">{hint.prefix}</strong>
        </p>
      )}

      <div className="flex w-full flex-1 items-center justify-center">
        <div className="relative aspect-square w-[min(19rem,78vw,42dvh)] touch-manipulation select-none">
          {order.map((t, i) => (
            <button
              key={t}
              disabled={used[t + 1]}
              onClick={() => tap(t + 1)}
              style={pos(i)}
              className="absolute flex h-[28%] w-[28%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-secondary text-[clamp(1.25rem,6.5vw,1.75rem)] font-bold uppercase text-secondary-foreground shadow transition-all duration-300 hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
            >
              {puzzle.outer[t]}
            </button>
          ))}
          <button
            disabled={used[0]}
            onClick={() => tap(0)}
            className="absolute left-1/2 top-1/2 flex h-[40%] w-[40%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-[clamp(1.75rem,8vw,2.25rem)] font-bold uppercase text-primary-foreground shadow-lg disabled:opacity-60"
          >
            {puzzle.center}
          </button>
        </div>
      </div>

      <form onSubmit={submit} className="flex w-full gap-2">
        <button
          type="button"
          onClick={shuffle}
          aria-label="Mélanger"
          className="flex shrink-0 items-center justify-center rounded-full border bg-card px-3 text-foreground"
        >
          <Shuffle className="h-5 w-5" />
        </button>
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setMsg("");
          }}
          disabled={revealed}
          placeholder="Tapez un mot…"
          aria-label="Mot"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-full border bg-background px-4 py-3 text-base uppercase tracking-widest text-foreground"
        />
        <button
          type="button"
          onClick={() => {
            setInput(input.slice(0, -1));
            setPicks(picks.slice(0, -1));
          }}
          aria-label="Effacer"
          className="rounded-full border px-4 py-3"
        >
          ⌫
        </button>
        <button
          type="submit"
          disabled={revealed}
          className="rounded-full bg-primary px-4 py-3 font-semibold sm:px-5 text-primary-foreground"
        >
          Valider
        </button>
      </form>
      {msg ? (
        <p
          role="status"
          aria-live="assertive"
          className={`rounded-full px-5 py-2 text-base font-bold shadow ${bad ? "bg-destructive text-destructive-foreground" : "bg-primary text-primary-foreground"}`}
        >
          {msg}
        </p>
      ) : (
        <p className="h-10 shrink-0" />
      )}
    </main>
  );
}
