"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dezenas } from "@/components/Dezenas";
import type { Backtest } from "@/core/history";
import { formatNumber, type Game, type Modality } from "@/core/modalities";
import type { WhatIfReport } from "@/core/whatif";
import { api, brDay, money } from "@/lib/format";
import { haptic } from "@/lib/sensory";

const TRIALS = [1_000, 10_000, 100_000];
const int = (n: number) => n.toLocaleString("pt-BR");
const pct = (p: number) => (p === 0 ? "0%" : p >= 0.0001 ? `${(p * 100).toLocaleString("pt-BR", { maximumFractionDigits: p < 0.01 ? 3 : 1 })}%` : `1 em ${int(Math.round(1 / p))}`);

/** Conta de 0 até o valor quando ele muda. */
function CountUp({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector("[data-reduce-motion='true']")) {
      const id = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(a + (value - a) * eased));
      if (t < 1) raf = requestAnimationFrame(tick); else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className={className}>{int(shown)}</span>;
}

function randomPick(min: number, max: number, k: number): number[] {
  const pool = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const buf = new Uint32Array(k);
  crypto.getRandomValues(buf);
  for (let i = 0; i < k; i++) {
    const j = i + (buf[i] % (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, k).sort((a, b) => a - b);
}

interface Props {
  modalities: Modality[];
  preset: { modalityId: string; game: Game; code: string } | null;
  /** Modalidades com histórico de concursos reais e quantos concursos há. */
  real?: { contests: Record<string, number>; start: boolean };
  haptics: boolean;
}

/** `trials` = 0 significa "contra os concursos reais". */
const REAL = 0;

export function WhatIf({ modalities, preset, real, haptics }: Props) {
  const [modalityId, setModalityId] = useState(preset?.modalityId ?? modalities[0].id);
  const m = modalities.find((x) => x.id === modalityId)!;
  const [game, setGame] = useState<Game>(() => preset?.game ?? m.pools.map(() => []));
  const [trials, setTrials] = useState(real?.start && real.contests[modalityId] ? REAL : 10_000);
  const [report, setReport] = useState<WhatIfReport | null>(null);
  const [past, setPast] = useState<Backtest | null>(null);
  const hasReal = Boolean(real?.contests[modalityId]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<HTMLElement>(null);

  const complete = m.pools.every((p, i) => (game[i]?.length ?? 0) === p.pick);
  const maxShare = useMemo(() => (report ? Math.max(...report.rows.map((r) => Math.max(r.observedShare, r.theoreticalShare))) : 1), [report]);

  function changeModality(id: string) {
    const next = modalities.find((x) => x.id === id)!;
    setModalityId(id);
    setGame(next.pools.map(() => []));
    if (trials === REAL && !real?.contests[id]) setTrials(10_000);
    setReport(null);
    setPast(null);
    setError(null);
  }

  function toggle(pool: number, n: number) {
    const p = m.pools[pool];
    setReport(null);
    setPast(null);
    setGame((cur) => m.pools.map((_, i) => {
      const g = cur[i] ?? [];
      if (i !== pool) return g;
      if (g.includes(n)) return g.filter((x) => x !== n);
      if (g.length >= p.pick) return g;
      haptic(haptics, 8);
      return [...g, n].sort((a, b) => a - b);
    }));
  }

  async function run() {
    setBusy(true);
    setError(null);
    try {
      if (trials === REAL) {
        const res = await api<{ report: Backtest }>("/api/history", { method: "POST", body: { action: "backtest", modalityId, game: game[0] } });
        setPast(res.report);
      } else {
        const res = await api<{ report: WhatIfReport }>("/api/whatif", { method: "POST", body: { modalityId, game, trials } });
        setReport(res.report);
      }
      haptic(haptics, [12, 50, 18]);
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const main = m.pools[0];
  const top = report ? report.rows[report.rows.length - 1] : null;
  return (
    <div className="space-y-6">
      <div>
        <label className="label" htmlFor="es-mod">Modalidade</label>
        <select id="es-mod" className="field" value={modalityId} onChange={(e) => changeModality(e.target.value)}>
          {modalities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>

      {m.pools.map((p, i) => {
        const chosen = game[i] ?? [];
        const full = chosen.length >= p.pick;
        return (
          <fieldset key={p.id}>
            <legend className="mb-2 flex w-full items-baseline justify-between gap-3">
              <span>{i === 0 ? "Seus números" : p.label}</span>
              <span className={`num text-sm ${full ? "text-verde" : "text-mute"}`} aria-live="polite">{chosen.length} de {p.pick}</span>
            </legend>
            <div className={`grid gap-1.5 ${p.valueLabels ? "grid-cols-3 sm:grid-cols-4" : "grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))]"}`}>
              {Array.from({ length: p.max - p.min + 1 }, (_, k) => p.min + k).map((n) => {
                const on = chosen.includes(n);
                return (
                  <button key={n} type="button" aria-pressed={on} disabled={!on && full} onClick={() => toggle(i, n)}
                    className={`pick ${on ? "pick-on" : ""} ${p.valueLabels ? "font-sans text-sm" : "num"}`}>
                    {p.valueLabels?.[n] ?? formatNumber(p, n)}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex gap-5 text-sm">
              <button type="button" className="min-h-11 text-mute underline-offset-4 hover:text-ivory hover:underline"
                onClick={() => { setReport(null); setPast(null); setGame((cur) => m.pools.map((_, j) => (j === i ? randomPick(p.min, p.max, p.pick) : cur[j] ?? []))); }}>
                Preencher ao acaso
              </button>
              {chosen.length > 0 && (
                <button type="button" className="min-h-11 text-mute underline-offset-4 hover:text-ivory hover:underline"
                  onClick={() => { setReport(null); setPast(null); setGame((cur) => m.pools.map((_, j) => (j === i ? [] : cur[j] ?? []))); }}>
                  Limpar
                </button>
              )}
            </div>
          </fieldset>
        );
      })}

      <fieldset>
        <legend className="label">Sorteios</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Sorteios">
          {TRIALS.map((t) => (
            <button key={t} type="button" role="radio" aria-checked={trials === t} onClick={() => { setTrials(t); setReport(null); setPast(null); }}
              className={`num flex min-h-11 flex-1 items-center justify-center rounded-xl border transition-colors ${trials === t ? "border-gold text-ivory" : "border-line text-mute"}`}>
              {int(t)}
            </button>
          ))}
          {hasReal && (
            <button type="button" role="radio" aria-checked={trials === REAL} onClick={() => { setTrials(REAL); setReport(null); setPast(null); }}
              className={`flex min-h-11 w-full items-center justify-center rounded-xl border transition-colors ${trials === REAL ? "border-gold text-ivory" : "border-line text-mute"}`}>
              Os <span className="num mx-1.5">{int(real!.contests[modalityId])}</span> concursos reais
            </button>
          )}
        </div>
      </fieldset>

      <button className="btn btn-primary w-full" onClick={run} disabled={!complete || busy}>
        {busy ? (trials === REAL ? "Conferindo…" : "Simulando…") : !complete ? `Escolha ${main.pick} números` : trials === REAL ? "Conferir nos concursos reais" : `Simular ${int(trials)} sorteios`}
      </button>
      {error && <p role="alert" className="text-rubro">{error}</p>}

      {past && trials === REAL && (
        <section ref={resultRef} aria-label="Concursos reais" className="rise-in scroll-mt-6 space-y-6">
          <p className="text-center" aria-live="polite">
            <CountUp value={past.prized} className="block text-6xl font-light tabular-nums text-gold" />
            <span className="text-lg">
              {past.prized === 1 ? "concurso premiado" : "concursos premiados"} em <span className="num">{int(past.contests)}</span>
            </span>
            <span className="mt-1 block text-sm text-mute">De {brDay(past.first.date)} a {brDay(past.last.date)}. Melhor resultado: {past.best} {past.best === 1 ? "acerto" : "acertos"}.</span>
          </p>

          {past.top.length > 0 && (
            <div className="panel space-y-4">
              <h2 className="text-lg">{past.prized > 0 ? "Quando teria dado prêmio" : "Os concursos mais próximos"}</h2>
              <ol className="space-y-4">
                {past.top.map((t) => (
                  <li key={t.contest} className="space-y-2 border-t border-line pt-3 first:border-0 first:pt-0" data-concurso={t.contest}>
                    <p className="flex items-baseline justify-between gap-3 text-[0.95rem]">
                      <span>Concurso <span className="num">{int(t.contest)}</span> <span className="text-mute">· {brDay(t.date)}</span></span>
                      <span className="num text-gold">{t.hits} {t.hits === 1 ? "acerto" : "acertos"}</span>
                    </p>
                    <Dezenas modality={{ ...m, pools: [{ ...main, pick: main.drawn }] }} game={[t.numbers]} drawn={[game[0]]} />
                  </li>
                ))}
              </ol>
              {past.prized > past.top.length && <p className="text-sm text-mute">Mostrando os {past.top.length} melhores de {int(past.prized)}.</p>}
            </div>
          )}

          <div className="panel">
            <h2 className="text-lg">Concursos por quantidade de acertos</h2>
            <table className="mt-3 w-full text-left text-[0.95rem]">
              <caption className="sr-only">Concursos reais por quantidade de acertos, comparados à chance teórica</caption>
              <thead className="text-sm text-mute">
                <tr><th className="w-20 py-1 font-normal">Acertos</th><th className="font-normal">Concursos</th><th className="text-right font-normal">Real</th><th className="text-right font-normal">Teoria</th></tr>
              </thead>
              <tbody className="num">
                {past.rows.filter((r) => r.observed > 0 || r.theoreticalShare > 0).map((r) => (
                  <tr key={r.hits} className="border-t border-line">
                    <td className="py-2">{r.hits}</td>
                    <td data-count>{int(r.observed)}</td>
                    <td className="text-right">{pct(r.observedShare)}</td>
                    <td className="text-right text-mute">{pct(r.theoreticalShare)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="panel grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[0.95rem]">
            <dt className="text-mute">Média de acertos por concurso</dt>
            <dd className="num text-right">{past.meanHits.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} <span className="text-mute">(teoria {past.theoreticalMean.toLocaleString("pt-BR", { maximumFractionDigits: 3 })})</span></dd>
            <dt className="text-mute">Custo de jogar em todos, no preço de hoje</dt>
            <dd className="num text-right">{money(past.costCents, m.currency)}</dd>
          </dl>
        </section>
      )}

      {report && top && trials !== REAL && (
        <section ref={resultRef} aria-label="Resultado" className="rise-in scroll-mt-6 space-y-6">
          <p className="text-center" aria-live="polite">
            <CountUp value={top.observed} className="block text-6xl font-light tabular-nums text-gold" />
            <span className="text-lg">
              {top.observed === 1 ? "vez" : "vezes"} com {top.hits} acertos em <span className="num">{int(report.trials)}</span> sorteios
            </span>
          </p>

          <div className="panel space-y-3">
            <h2 className="text-lg">O melhor sorteio</h2>
            <p className="text-mute">
              <span className="text-ivory">{report.best} {report.best === 1 ? "acerto" : "acertos"}</span>, no sorteio nº <span className="num text-ivory">{int(report.bestAt)}</span>. Em dourado, os seus números que saíram.
            </p>
            <Dezenas modality={{ ...m, pools: [{ ...main, pick: main.drawn }] }} game={[report.bestDraw]} drawn={[game[0]]} animate />
          </div>

          <div className="panel">
            <h2 className="text-lg">Quantas vezes cada resultado apareceu</h2>
            <table className="mt-3 w-full text-left text-[0.95rem]">
              <caption className="sr-only">Sorteios simulados por quantidade de acertos, comparados à chance teórica</caption>
              <thead className="text-sm text-mute">
                <tr><th className="py-1 font-normal">Acertos</th><th className="font-normal">Sorteios</th><th className="text-right font-normal">Simulado</th><th className="text-right font-normal">Teoria</th></tr>
              </thead>
              <tbody className="num">
                {report.rows.map((r, i) => (
                  <tr key={r.hits} className="border-t border-line align-middle">
                    <td className="py-2">{r.hits}</td>
                    <td className="w-[38%] pr-3">
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                          <span className="bar-x block h-full rounded-full bg-gold" style={{ width: `${Math.max(r.observed ? 2 : 0, (r.observedShare / maxShare) * 100)}%`, animationDelay: `${i * 50}ms` }} />
                        </span>
                        <span data-count className="w-14 text-right text-sm text-mute">{int(r.observed)}</span>
                      </span>
                    </td>
                    <td className="text-right">{pct(r.observedShare)}</td>
                    <td className="text-right text-mute">{pct(r.theoreticalShare)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="panel grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[0.95rem]">
            <dt className="text-mute">Média de acertos por sorteio</dt>
            <dd className="num text-right">{report.meanHits.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} <span className="text-mute">(teoria {report.theoreticalMean.toLocaleString("pt-BR", { maximumFractionDigits: 3 })})</span></dd>
            <dt className="text-mute">Tempo que {int(report.trials)} concursos levam</dt>
            <dd className="num text-right">{report.years >= 1 ? `${int(Math.round(report.years))} anos` : `${int(Math.round(report.years * 12))} meses`}</dd>
            <dt className="text-mute">Custo de jogar em todos</dt>
            <dd className="num text-right">{money(report.costCents, m.currency)}</dd>
            {m.pools.length > 1 && (<><dt className="text-mute">Sorteios com todos os grupos certos</dt><dd className="num text-right">{int(report.jackpots)}</dd></>)}
          </dl>

          <button className="btn btn-secondary w-full" onClick={run} disabled={busy}>Simular outros {int(trials)} sorteios</button>
        </section>
      )}
    </div>
  );
}
