import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { buildPuzzle, isValid, normalize, seedFromDate, type Puzzle } from "@/lib/wordwheel";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "La Roue des Mots — jeu quotidien" },
      { name: "description", content: "Trouvez un maximum de mots français avec 9 lettres. Une nouvelle roue chaque jour." },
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
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const d = today();
    setDate(d);
    fetch("/mots.txt").then((r) => r.text()).then((t) => {
      setPuzzle(buildPuzzle(t.split("\n"), seedFromDate(d)));
      const saved = JSON.parse(localStorage.getItem(`roue-${d}`) ?? "{}") as { found?: string[]; revealed?: boolean };
      setFound(saved.found ?? []);
      setRevealed(saved.revealed ?? false);
    });
  }, []);

  useEffect(() => {
    if (date && puzzle) localStorage.setItem(`roue-${date}`, JSON.stringify({ found, revealed }));
  }, [found, revealed, date, puzzle]);

  const letters = useMemo(() => new Set(puzzle ? [puzzle.center, ...puzzle.outer] : []), [puzzle]);
  const solSet = useMemo(() => new Set(puzzle?.solutions), [puzzle]);

  if (!puzzle) return <main className="flex min-h-screen items-center justify-center text-muted-foreground">Préparation de la roue…</main>;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = normalize(input);
    setInput("");
    if (revealed) return;
    if (w.length < 4) return setMsg("Au moins 4 lettres");
    if (!w.includes(puzzle.center)) return setMsg(`Il faut la lettre ${puzzle.center.toUpperCase()}`);
    if (new Set(w).size !== w.length) return setMsg("Chaque lettre une seule fois");
    if (!isValid(w, puzzle.center, letters)) return setMsg("Lettres non autorisées");
    if (found.includes(w)) return setMsg("Déjà trouvé");
    if (!solSet.has(w)) return setMsg("Mot inconnu");
    setFound([w, ...found]);
    setMsg(new Set(w).size === 9 ? "🎉 Le super mot !" : "Bravo !");
  };

  const shown = revealed ? puzzle.solutions : found;
  const recent = shown.slice(0, 8);
  const rest = shown.slice(8);
  const pos = (i: number) => {
    const a = (i / 8) * 2 * Math.PI - Math.PI / 2;
    return { left: `${50 + 36 * Math.cos(a)}%`, top: `${50 + 36 * Math.sin(a)}%` };
  };
  const Word = ({ w }: { w: string }) => (
    <span className={`rounded-full px-3 py-1 text-sm uppercase tracking-wide ${found.includes(w) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"} ${new Set(w).size === 9 ? "ring-2 ring-accent font-bold" : ""}`}>{w}</span>
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center gap-6 px-4 py-8">
      <header className="text-center">
        <h1 className="font-display text-4xl font-bold text-foreground">La Roue des Mots</h1>
        <p className="text-sm text-muted-foreground">{new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</p>
      </header>

      <section className="w-full rounded-2xl border bg-card p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-semibold text-foreground">{found.length}/{puzzle.solutions.length} mots trouvés</span>
          {rest.length > 0 && (
            <button onClick={() => setOpen(!open)} className="text-sm text-primary underline">
              {open ? "Masquer" : `Voir tout (+${rest.length})`}
            </button>
          )}
        </div>
        <div className="flex max-h-[4.75rem] flex-wrap gap-2 overflow-hidden">
          {recent.length ? recent.map((w) => <Word key={w} w={w} />) : <span className="text-sm text-muted-foreground">Aucun mot pour l'instant</span>}
        </div>
        {open && <div className="mt-2 flex flex-wrap gap-2 border-t pt-2">{rest.map((w) => <Word key={w} w={w} />)}</div>}
      </section>

      <div className="relative aspect-square w-80 max-w-full">
        <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
        {puzzle.outer.map((l, i) => (
          <button key={l} disabled={input.includes(l)} onClick={() => setInput(input + l)} style={pos(i)} className="absolute flex h-[5.5rem] w-[5.5rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-secondary text-3xl font-bold uppercase text-secondary-foreground shadow transition hover:scale-105 disabled:opacity-40 disabled:hover:scale-100">{l}</button>
        ))}
        <button disabled={input.includes(puzzle.center)} onClick={() => setInput(input + puzzle.center)} className="absolute left-1/2 top-1/2 flex h-32 w-32 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-4xl font-bold uppercase text-primary-foreground shadow-lg disabled:opacity-60">{puzzle.center}</button>
      </div>

      <form onSubmit={submit} className="flex w-full gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} disabled={revealed} placeholder="Tapez un mot…" aria-label="Mot" className="min-w-0 flex-1 rounded-full border bg-background px-4 py-2 uppercase tracking-widest text-foreground" />
        <button type="button" onClick={() => setInput(input.slice(0, -1))} className="rounded-full border px-4">⌫</button>
        <button type="submit" disabled={revealed} className="rounded-full bg-primary px-5 font-semibold text-primary-foreground">Valider</button>
      </form>
      <p className="h-5 text-sm font-medium text-accent-foreground">{msg}</p>

      {!revealed ? (
        <button onClick={() => confirm("Révéler toutes les solutions ?") && (setRevealed(true), setOpen(true))} className="text-sm text-muted-foreground underline">Révéler toutes les solutions</button>
      ) : (
        <p className="text-sm text-muted-foreground">Super mot : <strong className="uppercase text-foreground">{puzzle.pangram}</strong> — nouvelle roue demain !</p>
      )}
    </main>
  );
}
