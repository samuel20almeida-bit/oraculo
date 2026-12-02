"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Dezenas } from "@/components/Dezenas";
import { Sphere } from "@/components/Sphere";
import { formatBig } from "@/core/math/combinatorics";
import { formatNumber, type Game, type Modality } from "@/core/modalities";
import type { HitsRow } from "@/core/simulation";
import { api, dateTime } from "@/lib/format";
import { Ambience, haptic } from "@/lib/sensory";
import type { SimulationRow } from "@/server/services";

export type SimulationView = Omit<SimulationRow, "created_at"> & { created_at: string };

/** Duração de cada estágio e da abertura final, em milissegundos. */
const STAGE_MS = 1600;
const OPENING_MS = 1900;

/** A combinação em uma linha tipográfica: 04 · 11 · 17 · 28 · 33 · 52 */
function Combination({ modality, combination, animate, size }: { modality: Modality; combination: Game; animate?: boolean; size: "hero" | "page" }) {
  if (combination[0].length > 8) return <Dezenas modality={modality} game={combination} animate={animate} />;
  let k = 0;
  // Tamanho que mantém o grupo principal em uma única linha em qualquer largura de tela:
  // cada número ocupa ~1,21em e cada separador ~1em.
  const n = combination[0].length;
  const fontSize = `min(${size === "hero" ? 3 : 2.5}rem, calc((100vw - ${size === "hero" ? 3 : 5.6}rem) / ${(n * 1.21 + (n - 1)).toFixed(2)}))`;
  return (
    <div className="space-y-3">
      {modality.pools.map((p, i) => (
        <div key={p.id}>
          {i > 0 && <p className="mb-1 text-sm text-mute">{p.label}</p>}
          <p aria-label={`${p.label}: ${combination[i].map((n) => p.valueLabels?.[n] ?? formatNumber(p, n)).join(", ")}`}
            style={i === 0 ? { fontSize } : undefined}
            className={`num combination-glow flex items-baseline justify-center font-light ${i > 0 ? "flex-wrap text-2xl text-gold" : "whitespace-nowrap text-ivory"}`}>
            {combination[i].map((n, j) => (
              <span key={n} aria-hidden="true" className={animate ? "number-in" : ""} style={animate ? { animationDelay: `${k++ * 110}ms` } : undefined}>
                {j > 0 && <span className="mx-[0.2em] text-gold">·</span>}
                {p.valueLabels?.[n] ?? formatNumber(p, n)}
              </span>
            ))}
          </p>
        </div>
      ))}
    </div>
  );
}

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z" />
      {on ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
    </svg>
  );
}

interface SequenceProps {
  simulation: SimulationView;
  modality: Modality;
  sound: boolean;
  haptics: boolean;
  onClose: () => void;
}

/**
 * Sequência Laplace. Os quatro estágios exibem o resultado das operações
 * que o servidor já executou e registrou; nada aqui é calculado ou estimado.
 * fase 1–4: estágios · 5: "Simulação concluída." (a esfera se abre) · 6: revelação.
 */
function Sequence({ simulation, modality, sound, haptics, onClose }: SequenceProps) {
  const [phase, setPhase] = useState(1);
  const [soundOn, setSoundOn] = useState(sound);
  const ambience = useRef<Ambience | null>(null);

  useEffect(() => {
    if (phase >= 6) return;
    const t = window.setTimeout(() => setPhase((p) => p + 1), phase === 5 ? OPENING_MS : STAGE_MS);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (!soundOn) { ambience.current?.stop(); ambience.current = null; return; }
    ambience.current ??= new Ambience();
    ambience.current.start();
  }, [soundOn]);
  useEffect(() => () => { ambience.current?.stop(); }, []);

  useEffect(() => {
    if (phase <= 4) { ambience.current?.stage(phase); haptic(haptics, 10); }
    if (phase === 6) { ambience.current?.reveal(); haptic(haptics, [14, 60, 22]); }
  }, [phase, haptics]);

  const stage = simulation.stages[Math.min(phase, 4) - 1];
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-obsidian px-6 pb-8 pt-6" role="dialog" aria-modal="true" aria-label="Sequência Laplace">
      <div className="flex w-full max-w-md items-center justify-between">
        <ol className="num flex gap-4 text-sm" aria-label="Estágios">
          {simulation.stages.map((s, i) => (
            <li key={s.id} aria-current={phase === i + 1 ? "step" : undefined}
              className={`transition-colors ${phase === i + 1 ? "text-gold" : phase > i + 1 ? "text-ivory" : "text-line"}`}>
              {s.numeral}<span className="sr-only"> {s.module}{phase > i + 1 ? ", concluído" : ""}</span>
            </li>
          ))}
        </ol>
        <button className="flex h-11 w-11 items-center justify-center rounded-xl text-mute hover:text-ivory" aria-pressed={soundOn}
          aria-label={soundOn ? "Desativar som" : "Ativar som"} onClick={() => setSoundOn((v) => !v)}>
          <SoundIcon on={soundOn} />
        </button>
      </div>

      <Sphere stage={phase} className="mt-2 w-[min(74vw,300px)] shrink-0" />

      <div className="flex min-h-44 w-full max-w-md shrink-0 flex-col items-center text-center" aria-live="polite">
        {phase <= 4 && (
          <div key={phase} className="rise-in">
            <p className="num text-sm tracking-[0.14em] text-gold">ESTÁGIO {stage.numeral} · {stage.module}</p>
            <h2 className="mt-2 text-xl">{stage.operation}</h2>
            <ul className="mt-2 space-y-0.5 text-mute">
              {stage.lines.map((line) => <li key={line} className="num text-sm">{line}</li>)}
            </ul>
          </div>
        )}
        {phase === 5 && <h2 className="rise-in mt-6 text-3xl font-light">Simulação concluída.</h2>}
        {phase === 6 && (
          <div className="w-full">
            <p className="rise-in text-mute">Simulação concluída.</p>
            <div className="mt-4"><Combination modality={modality} combination={simulation.combination} animate size="hero" /></div>
            <p className="rise-in mt-4 text-sm text-mute" style={{ animationDelay: "900ms" }}>
              Combinação simulada, {modality.name}. Experimento <span className="num">{simulation.code}</span>.
            </p>
          </div>
        )}
      </div>

      <div className="mt-auto w-full max-w-xs shrink-0 pt-4">
        {phase < 6
          ? <button className="btn btn-secondary w-full" onClick={() => setPhase(6)}>Revelar agora</button>
          : <button className="btn btn-primary w-full" onClick={onClose}>Ver registro</button>}
      </div>
    </div>
  );
}

const share = (p: number) => (p >= 0.0001 ? `${(p * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%` : `1 em ${formatBig(BigInt(Math.round(1 / p)))}`);

const noSubscription = () => () => undefined;

interface Props {
  simulation: SimulationView;
  modality: Modality;
  hits: HitsRow[];
  play: boolean;
  sound: boolean;
  haptics: boolean;
}

export function Experience({ simulation: initial, modality: m, hits, play, sound, haptics }: Props) {
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
  const [playing, setPlaying] = useState(play);
  const [simulation, setSimulation] = useState(initial);
  const [showOdds, setShowOdds] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = useCallback(() => { setPlaying(false); window.history.replaceState(null, "", window.location.pathname); }, []);
  const s = simulation;

  async function toggleSaved() {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ simulation: SimulationView }>(`/api/simulations/${s.id}`, { method: "PUT", body: { saved: !s.saved } });
      setSimulation(res.simulation);
      haptic(haptics, 10);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    const text = m.pools.map((p, i) => `${i > 0 ? `${p.label}: ` : ""}${s.combination[i].map((n) => p.valueLabels?.[n] ?? formatNumber(p, n)).join(" · ")}`).join("\n");
    await navigator.clipboard.writeText(`${m.name}, combinação simulada (${s.code})\n${text}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Fora de <main>: a sequência cobre a tela inteira, acima da navegação. */}
      {playing && (mounted
        ? createPortal(<Sequence simulation={s} modality={m} sound={sound} haptics={haptics} onClose={close} />, document.body)
        : <div className="fixed inset-0 z-50 bg-obsidian" />)}

      <header className="text-center">
        <p className="text-sm text-mute">Combinação simulada</p>
        <h1 className="mt-1 text-3xl font-light">{m.name}</h1>
        <p className="mt-1 text-sm text-mute">
          Experimento <span className="num">{s.code}</span>, {dateTime(s.created_at)}
        </p>
      </header>

      <section className="panel py-8" aria-label="Combinação simulada">
        <Combination modality={m} combination={s.combination} size="page" />
      </section>

      <p className="text-center text-mute">
        Sem vantagem preditiva comprovada. Esta combinação tem a mesma chance de qualquer outra:{" "}
        <span className="num text-ivory">1 em {formatBig(s.one_in)}</span>.
      </p>

      <div className="space-y-2.5">
        {s.saved
          ? <p className="confirm w-full justify-center">Combinação salva</p>
          : <button className="btn btn-primary w-full" onClick={toggleSaved} disabled={busy}>Salvar combinação</button>}
        <button className="btn btn-secondary w-full" aria-expanded={showOdds} onClick={() => setShowOdds((v) => !v)}>
          {showOdds ? "Ocultar probabilidades" : "Ver probabilidades"}
        </button>
        <div className="flex justify-center gap-6 pt-1 text-sm">
          <button className="min-h-11 text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={copy}>{copied ? "Copiado" : "Copiar"}</button>
          {s.saved && <button className="min-h-11 text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={toggleSaved} disabled={busy}>Remover dos salvos</button>}
          <Link href="/" className="flex min-h-11 items-center text-mute underline-offset-4 hover:text-ivory hover:underline">Nova simulação</Link>
        </div>
        {error && <p role="alert" className="text-center text-rubro">{error}</p>}
      </div>

      {showOdds && (
        <section className="panel rise-in space-y-4" aria-labelledby="prob">
          <h2 id="prob" className="text-xl">Probabilidades</h2>
          <dl className="space-y-2 text-[0.95rem]">
            {s.pools.map((pm) => (
              <div key={pm.poolId} className="flex flex-wrap justify-between gap-x-4">
                <dt className="text-mute">Combinações possíveis{s.pools.length > 1 ? ` (${pm.label.toLowerCase()})` : ""}</dt>
                <dd className="num">C({pm.n}, {pm.k}) = {formatBig(pm.space)}</dd>
              </div>
            ))}
            <div className="flex flex-wrap justify-between gap-x-4">
              <dt className="text-mute">Chance de coincidir com um sorteio</dt>
              <dd className="num">1 em {formatBig(s.one_in)}</dd>
            </div>
          </dl>
          <table className="w-full text-left text-[0.95rem]">
            <caption className="mb-1 text-left text-sm text-mute">
              Chance de cada quantidade de acertos{m.pools.length > 1 ? ` (${m.pools[0].label.toLowerCase()})` : ""} contra um sorteio uniforme
            </caption>
            <thead className="text-sm text-mute"><tr><th className="py-1 font-normal">Acertos</th><th className="text-right font-normal">Chance</th></tr></thead>
            <tbody className="num">
              {hits.map((h) => (
                <tr key={h.hits} className="border-t border-line"><td className="py-1.5">{h.hits}</td><td className="text-right">{share(h.probability)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <details className="panel">
        <summary className="cursor-pointer text-lg">Como foi calculado</summary>
        <ol className="mt-4 space-y-4">
          {s.stages.map((st) => (
            <li key={st.id}>
              <p className="num text-sm tracking-[0.1em] text-gold">ESTÁGIO {st.numeral} · {st.module}</p>
              <p>{st.operation}</p>
              <ul className="num text-sm text-mute">{st.lines.map((l) => <li key={l}>{l}</li>)}</ul>
            </li>
          ))}
        </ol>
        <p className="hash mt-4">Motor {s.engine_version}. Registro sha256 {s.record_hash}</p>
      </details>
    </div>
  );
}
