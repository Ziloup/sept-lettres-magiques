import { useEffect, useState } from "react";
import { fetchDefinition, type DefinitionResult } from "@/lib/definitions";
import { t } from "@/lib/i18n";
import type { Language } from "@/lib/languages";

type DefinitionDialogProps = {
  language: Language;
  word: string;
  showWord?: boolean;
  onClose: () => void;
};

export function DefinitionDialog({
  language,
  word,
  showWord = true,
  onClose,
}: DefinitionDialogProps) {
  const [result, setResult] = useState<DefinitionResult | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setResult(null);
    setError(false);
    fetchDefinition(language, word)
      .then((value) => {
        if (active) setResult(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [language, word]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const hasDefinitions = result && result.groups.some((group) => group.definitions.length > 0);
  const showCnrtlFallback = language === "fr" && result && !hasDefinitions && result.cnrtlUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="definition-title"
        className="max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-2xl border bg-card p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">{t(language, "definitions")}</p>
            <h2 id="definition-title" className="mt-1 font-display text-2xl font-bold uppercase">
              {showWord ? word : t(language, "hintDefinition")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(language, "close")}
            autoFocus
            className="rounded-full border px-3 py-1 text-sm"
          >
            ×
          </button>
        </div>
        <div className="mt-4 text-sm leading-6 text-foreground">
          {!result && !error && <p>{t(language, "definitionLoading")}</p>}
          {error && <p>{t(language, "definitionError")}</p>}
          {result && !hasDefinitions && !showCnrtlFallback && <p>{t(language, "noDefinition")}</p>}
          {hasDefinitions && (
            <div className="mt-4 space-y-2">
              {result.groups.map((group, index) => (
                <details
                  key={`${group.label ?? "definitions"}-${index}`}
                  open={index === 0}
                  className="rounded-lg border px-3 py-2"
                >
                  <summary className="cursor-pointer text-sm font-medium">
                    {group.label ?? t(language, "definitions")} · {group.definitions.length}
                  </summary>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6">
                    {group.definitions.map((definition) => (
                      <li key={definition}>{definition}</li>
                    ))}
                  </ol>
                </details>
              ))}
            </div>
          )}
          {showCnrtlFallback && (
            <div className="rounded-lg border border-dashed p-4 text-center">
              <p className="text-muted-foreground">{t(language, "noDefinition")}</p>
              <a
                href={result.cnrtlUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block text-sm text-primary underline"
              >
                {t(language, "viewOnCnrtl")}
              </a>
            </div>
          )}
        </div>
        {result && (
          <a
            href={showWord ? result.sourceUrl : "https://www.wiktionary.org/"}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-block text-xs text-primary underline"
          >
            {t(language, "definitionSource")}
          </a>
        )}
      </div>
    </div>
  );
}
