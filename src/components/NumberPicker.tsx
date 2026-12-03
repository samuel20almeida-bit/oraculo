"use client";
import { formatNumber, type Pool } from "@/core/modalities";
import { haptic } from "@/lib/sensory";

interface Props {
  pool: Pool;
  chosen: number[];
  /** Quantos números podem ser marcados. */
  limit: number;
  legend: string;
  haptics?: boolean;
  onChange: (next: number[]) => void;
}

/** Grade de números de um grupo da modalidade, com contagem do que falta. */
export function NumberPicker({ pool: p, chosen, limit, legend, haptics = false, onChange }: Props) {
  const full = chosen.length >= limit;
  function toggle(n: number) {
    if (chosen.includes(n)) return onChange(chosen.filter((x) => x !== n));
    if (full) return;
    haptic(haptics, 8);
    onChange([...chosen, n].sort((a, b) => a - b));
  }
  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-baseline justify-between gap-3">
        <span>{legend}</span>
        <span className={`num text-sm ${full ? "text-verde" : "text-mute"}`} aria-live="polite">{chosen.length} de {limit}</span>
      </legend>
      <div className={`grid gap-1.5 ${p.valueLabels ? "grid-cols-3 sm:grid-cols-4" : "grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))]"}`}>
        {Array.from({ length: p.max - p.min + 1 }, (_, k) => p.min + k).map((n) => {
          const on = chosen.includes(n);
          return (
            <button key={n} type="button" aria-pressed={on} disabled={!on && full} onClick={() => toggle(n)}
              className={`pick ${on ? "pick-on" : ""} ${p.valueLabels ? "font-sans text-sm" : "num"}`}>
              {p.valueLabels?.[n] ?? formatNumber(p, n)}
            </button>
          );
        })}
      </div>
      {chosen.length > 0 && (
        <button type="button" className="mt-2 min-h-11 text-sm text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={() => onChange([])}>Limpar</button>
      )}
    </fieldset>
  );
}
