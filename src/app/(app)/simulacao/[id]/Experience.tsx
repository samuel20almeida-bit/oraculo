"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Dezenas } from "@/components/Dezenas";
import { Nucleus } from "@/components/Nucleus";
import { SharedNucleus } from "@/components/Screen";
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

/**
 * A combinação em uma linha tipográfica: 04 · 11 · 17 · 28 · 33 · 52.
 * Com `shown`, só os primeiros números estão fixados; os demais embaralham
 * (`noise` muda a cada quadro do embaralhamento).
 */
function Combination({ modality, combination, shown, noise = 0 }: { modality: Modality; combination: Game; shown?: number; noise?: number }) {
  let k = 0;
  // Tamanho que mantém o grupo principal em uma única linha em qualquer largura de tela:
  // cada número ocupa ~1,21em e cada separador ~1em.
  const n = combination[0].length;
  const fontSize = `min(3rem, calc((100vw - 3rem) / ${(n * 1.21 + (n - 1)).toFixed(2)}))`;
  return (
    <div className="space-y-3">
      {modality.pools.map((p, i) => (
        <div key={p.id}>
          {i > 0 && <p className="mb-1 text-sm text-mute">{p.label}</p>}
          <p aria-label={`${p.label}: ${combination[i].map((n) => p.valueLabels?.[n] ?? formatNumber(p, n)).join(", ")}`}
            style={i === 0 ? { fontSize } : undefined}
            className={`num flex items-baseline justify-center font-light ${i > 0 ? "flex-wrap text-2xl text-gold" : "whitespace-nowrap text-ivory"}`}>
            {combination[i].map((n, j) => {
              const idx = k++;
              const fixed = shown === undefined || idx < shown;
              // Enquanto não se fixa, mostra um valor qualquer do intervalo.
              const scrambled = p.min + ((noise * 7919 + idx * 104729 + n) % (p.max - p.min + 1));
              const value = fixed ? n : scrambled;
              return (
                <span key={`${n}-${fixed}`} aria-hidden="true"
                  className={fixed ? (shown === undefined ? "combination-glow" : "number-lock combination-glow") : "opacity-25 blur-[1.5px]"}>
                  {j > 0 && <span className="mx-[0.2em] text-gold">·</span>}
                  {p.valueLabels?.[value] ?? formatNumber(p, value)}
                </span>
              );
            })}
          </p>
        </div>
      ))}
    </div>
  );
}

/**
 * Revelação: os números se fixam um a um. Tocar adianta tudo.
 * Modalidades com muitos números (Lotomania) usam as placas, em cascata.
 */
function Reveal({ modality, combination, onNumber, onDone }: { modality: Modality; combination: Game; onNumber: (i: number) => void; onDone: () => void }) {
  const total = combination.reduce((n, g) => n + g.length, 0);
  const plates = combination[0].length > 8;
  const [shown, setShown] = useState(0);
  const [noise, setNoise] = useState(0);
  const cb = useRef({ onNumber, onDone });
  useEffect(() => { cb.current = { onNumber, onDone }; });
  const done = plates || shown >= total;

  useEffect(() => {
    if (plates) return;
    if (shown > 0) cb.current.onNumber(shown - 1);
    if (shown >= total) return;
    const t = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 650 : 520);
    return () => clearTimeout(t);
  }, [shown, total, plates]);
  useEffect(() => {
    if (done) { cb.current.onDone(); return; }
    const i = window.setInterval(() => setNoise((n) => n + 1), 70);
    return () => clearInterval(i);
  }, [done]);

  if (plates) return <Dezenas modality={modality} game={combination} animate />;
  return (
    <button type="button" className="block w-full cursor-default" aria-label="Revelar todos os números" disabled={done} onClick={() => setShown(total)}>
      <Combination modality={modality} combination={combination} shown={shown} noise={noise} />
    </button>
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
    if (phase === 5) { ambience.current?.open(); haptic(haptics, 18); }
  }, [phase, haptics]);
  const [revealed, setRevealed] = useState(false);
  const onNumber = useCallback((i: number) => { ambience.current?.tick(i); haptic(haptics, 9); }, [haptics]);
  const onDone = useCallback(() => { setRevealed(true); ambience.current?.reveal(); haptic(haptics, [14, 60, 22]); }, [haptics]);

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

      <SharedNucleus><Nucleus stage={phase} className="-my-4 w-[min(92vw,380px)] shrink-0" /></SharedNucleus>

      <div className="relative z-10 flex min-h-44 w-full max-w-md shrink-0 flex-col items-center text-center" aria-live="polite">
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
            <div className="mt-4"><Reveal modality={modality} combination={simulation.combination} onNumber={onNumber} onDone={onDone} /></div>
            <p className={`mt-4 text-sm text-mute transition-opacity duration-700 ${revealed ? "opacity-100" : "opacity-0"}`}>
              {modality.name}. Experimento <span className="num">{simulation.code}</span>.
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
  const [sharing, setSharing] = useState(false);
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
    await navigator.clipboard.writeText(`${m.name} (${s.code})\n${text}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  /** Cartão em imagem: compartilha pelo sistema do aparelho ou, sem isso, baixa o arquivo. */
  async function shareCard() {
    setSharing(true);
    setError(null);
    try {
      const res = await fetch(`/simulacao/${s.id}/cartao`);
      if (!res.ok) throw new Error("Não foi possível gerar o cartão.");
      const file = new File([await res.blob()], `oraculo-${s.code}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `ORÁCULO · ${m.name}` });
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Fora de <main>: a sequência cobre a tela inteira, acima da navegação. */}
      {playing && (mounted
        ? createPortal(<Sequence simulation={s} modality={m} sound={sound} haptics={haptics} onClose={close} />, document.body)
        : <div className="fixed inset-0 z-50 bg-obsidian" />)}

      <header className="text-center">
        <h1 className="text-3xl font-light">{m.name}</h1>
        <p className="mt-1 text-sm text-mute">
          Experimento <span className="num">{s.code}</span>, {dateTime(s.created_at)}
        </p>
      </header>

      <section className="flex justify-center py-2" aria-label="Combinação">
        <Dezenas modality={m} game={s.combination} />
      </section>

      <div className="space-y-2.5">
        {s.saved
          ? <p className="confirm w-full justify-center">Combinação salva</p>
          : <button className="btn btn-primary w-full" onClick={toggleSaved} disabled={busy}>Salvar combinação</button>}
        <button className="btn btn-secondary w-full" aria-expanded={showOdds} onClick={() => setShowOdds((v) => !v)}>
          {showOdds ? "Ocultar probabilidades" : "Ver probabilidades"}
        </button>
        <div className="flex flex-wrap justify-center gap-x-6 pt-1 text-sm">
          <button className="min-h-11 text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={copy}>{copied ? "Copiado" : "Copiar"}</button>
          <button className="min-h-11 text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={shareCard} disabled={sharing}>{sharing ? "Gerando…" : "Compartilhar"}</button>
          {s.saved && <button className="min-h-11 text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={toggleSaved} disabled={busy}>Remover dos salvos</button>}
          <Link href={`/comparar?a=${s.id}`} className="flex min-h-11 items-center text-mute underline-offset-4 hover:text-ivory hover:underline">Comparar</Link>
          <Link href="/" transitionTypes={["nav-back"]} className="flex min-h-11 items-center text-mute underline-offset-4 hover:text-ivory hover:underline">Nova simulação</Link>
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

      <nav aria-label="Explorar este resultado" className="grid gap-2.5 sm:grid-cols-2">
        <Link href={`/jogos?de=${s.id}`} transitionTypes={["nav-forward"]} className="panel block transition-colors hover:border-gold sm:col-span-2">
          <span className="block text-lg">Fiz este jogo</span>
          <span className="block text-sm text-mute">Anote o sorteio para conferir e acompanhar o prazo de resgate</span>
        </Link>
        <Link href={`/e-se?de=${s.id}`} transitionTypes={["nav-forward"]} className="panel block transition-colors hover:border-gold">
          <span className="block text-lg">E se eu tivesse jogado?</span>
          <span className="block text-sm text-mute">Estes números contra milhares de sorteios</span>
        </Link>
        <Link href={`/assistente?sobre=${s.id}`} transitionTypes={["nav-forward"]} className="panel block transition-colors hover:border-gold">
          <span className="block text-lg">Perguntar ao assistente</span>
          <span className="block text-sm text-mute">Entenda cada número deste registro</span>
        </Link>
      </nav>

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
