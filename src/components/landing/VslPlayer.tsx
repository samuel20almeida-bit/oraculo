"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/OracleMark";
import { Sphere } from "@/components/Sphere";
import { COMBINATION_EXAMPLE, cueAt, VSL_ACTS, VSL_DURATION, VSL_TIMELINE, type Visual } from "@/content/campanha";
import { Ambience } from "@/lib/sensory";
import { track } from "@/lib/track";
import { EditableImage, useEditing } from "./Edit";

/**
 * Player da VSL "A Revolução Laplace".
 * Se `videoUrl` existir, toca o arquivo com os controles nativos. Enquanto
 * a VSL não é filmada, reproduz o animatic do roteiro aprovado: os sete atos
 * no tempo previsto, com a locução como legenda.
 */
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Boxes({ open }: { open: number }) {
  return (
    <div className="text-center">
      <ol className="mx-auto grid w-[min(100%,28rem)] grid-cols-10 gap-1 sm:gap-2" aria-label={`${open} caixas possíveis de 10`}>
        {Array.from({ length: 10 }, (_, i) => (
          <li key={i} className={`num flex aspect-square items-center justify-center rounded-md border text-[0.6rem] transition-all duration-700 sm:rounded-lg sm:text-sm ${i < open ? "border-gold/70 text-ivory" : "border-line text-line"}`}>
            {i < open ? String(i + 1).padStart(2, "0") : "×"}
          </li>
        ))}
      </ol>
      <p className="num mt-3 text-2xl font-light text-gold sm:mt-5 sm:text-3xl">1 em {open}</p>
    </div>
  );
}

function Stage({ v, price }: { v: Visual; price: string }) {
  switch (v.kind) {
    case "clock":
      return <p className="num text-6xl font-light tracking-tight text-ivory sm:text-8xl">22:04</p>;
    case "fact":
      return (
        <div className="max-w-md text-center">
          <p className="text-5xl font-light tabular-nums text-gold sm:text-7xl">{v.year}</p>
          <p className="mt-3 text-lg text-ivory sm:text-2xl">{v.title}</p>
        </div>
      );
    case "case":
      return (
        <div className="max-w-md text-center">
          <p className="text-sm text-mute">{v.place}, {v.year}</p>
          <p className="mt-2 text-4xl font-light tabular-nums text-ivory sm:text-6xl">{v.value}</p>
        </div>
      );
    case "statement":
      return <Sphere orbit={false} className="w-[min(46%,220px)] opacity-70" />;
    case "transition":
      return (
        <div className="text-center">
          <p className="num text-xl tracking-[0.3em] text-gold sm:text-3xl">UNIVERSO LAPLACE</p>
          <p className="num mt-3 text-sm tracking-[0.5em] text-mute sm:text-base">FICÇÃO</p>
        </div>
      );
    case "boxes":
      return <Boxes open={v.open} />;
    case "sphere":
      return <Sphere stage={v.stage} className="w-[min(52%,260px)]" />;
    case "brand":
      return <Wordmark width={220} className="max-w-[60%]" />;
    case "protocol":
      return (
        <ul className="num space-y-2 text-sm sm:text-lg">
          {["LAPLACE — Inicializado.", "CHRONOS — Simulação concluída.", "HORIZON — Combinação gerada."].slice(0, v.lines).map((l) => (
            <li key={l} className="fade-in text-ivory"><span className="text-gold">›</span> {l}</li>
          ))}
          {v.lines === 0 && <li className="caret text-mute">Protocolo Laplace</li>}
        </ul>
      );
    case "combination":
      return (
        <div className="text-center">
          <p className="num combination-glow whitespace-nowrap text-[min(2.6rem,6.2vw)] font-light text-ivory">
            {COMBINATION_EXAMPLE.map((n, i) => <span key={n}>{i > 0 && <span className="mx-[0.2em] text-gold">·</span>}{n}</span>)}
          </p>
          <p className="mt-3 text-sm text-mute">Combinação simulada</p>
        </div>
      );
    case "price":
      return (
        <div className="text-center">
          <p className="text-5xl font-light tabular-nums text-ivory sm:text-7xl">{price}</p>
          <p className="mt-3 text-mute">Acesso à experiência ORÁCULO.</p>
        </div>
      );
    case "pills":
      return (
        <div className="flex items-center gap-8 sm:gap-14">
          <div className="text-center"><div className="capsule capsule-azul scale-75 sm:scale-100" /><p className="mt-4 text-mute">Voltar</p></div>
          <div className="text-center"><div className="capsule capsule-rubro scale-75 sm:scale-100" /><p className="mt-4 text-mute">Explorar</p></div>
        </div>
      );
    case "signature":
      return (
        <div className="flex flex-col items-center gap-4">
          <Wordmark width={200} className="max-w-[55%]" />
          <p className="text-lg font-light text-ivory sm:text-2xl">Além dos limites do acaso.</p>
        </div>
      );
    case "egg":
      return <p className="num text-sm text-verde sm:text-base">HUMAN_VARIABLE: UNKNOWN</p>;
  }
}

const visualKey = (v: Visual) => JSON.stringify(v);

interface Props {
  videoUrl?: string;
  startAct?: number;
  showNote: boolean;
  price: string;
  /** Legendas na ordem das falas do roteiro (editáveis no painel). */
  captions: string[];
  cover: string;
  coverCustom: boolean;
}

// Posição de cada fala com texto dentro da linha do tempo, para casar com `captions`.
const CAPTION_INDEX = new Map(VSL_TIMELINE.filter((c) => c.text).map((c, i) => [c.start, i]));

export function VslPlayer({ videoUrl, startAct, showNote, price, captions: captionTexts, cover, coverCustom }: Props) {
  const editing = useEditing();
  const initial = startAct && VSL_ACTS[startAct - 1] ? VSL_ACTS[startAct - 1].start : 0;
  const [time, setTime] = useState(initial);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(Boolean(startAct));
  const [captions, setCaptions] = useState(true);
  const [sound, setSound] = useState(false);
  const [active, setActive] = useState(true);
  const hideTimer = useRef<number | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const ambience = useRef<Ambience | null>(null);

  // Relógio do animatic.
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      setTime((cur) => {
        const next = cur + dt;
        if (next >= VSL_DURATION) { setPlaying(false); return VSL_DURATION; }
        return next;
      });
    }, 100);
    return () => clearInterval(id);
  }, [playing]);

  useEffect(() => {
    if (sound && playing) { ambience.current ??= new Ambience(); ambience.current.start(); }
    else { ambience.current?.stop(); ambience.current = null; }
  }, [sound, playing]);
  useEffect(() => () => { ambience.current?.stop(); }, []);

  // Os controles somem durante a reprodução e voltam ao menor gesto.
  const wake = useCallback(() => {
    setActive(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setActive(false), 2600);
  }, []);
  useEffect(() => () => { if (hideTimer.current) clearTimeout(hideTimer.current); }, []);

  const seek = useCallback((s: number, play?: boolean) => {
    setTime(Math.max(0, Math.min(VSL_DURATION, s)));
    setStarted(true);
    if (play !== undefined) setPlaying(play);
  }, []);

  // Métricas da VSL: primeiro play, cada ato alcançado e os quartos do vídeo (uma vez cada).
  const sent = useRef(new Set<string>());
  useEffect(() => {
    if (!playing) return;
    const once = (key: string, fn: () => void) => { if (!sent.current.has(key)) { sent.current.add(key); fn(); } };
    once("play", () => track("vsl_play"));
    const actNow = cueAt(time).act + 1;
    once(`ato${actNow}`, () => track("vsl_act", { ato: actNow }));
    for (const pct of [25, 50, 75, 100]) {
      if (time >= (VSL_DURATION * pct) / 100 - 0.2) once(`pct${pct}`, () => track("vsl_progress", { pct }));
    }
  }, [playing, time]);

  // Modo de gravação: o painel do diretor posiciona a VSL em um ato.
  useEffect(() => {
    const onCue = (e: Event) => {
      const act = VSL_ACTS[(e as CustomEvent<{ ato: number }>).detail.ato - 1];
      if (act) seek(act.start, true);
    };
    window.addEventListener("oraculo:vsl", onCue);
    return () => window.removeEventListener("oraculo:vsl", onCue);
  }, [seek]);

  if (videoUrl) {
    return (
      <video className="aspect-video w-full rounded-2xl border border-line bg-obsidian" src={videoUrl} controls playsInline preload="metadata" />
    );
  }

  const toggle = () => {
    if (time >= VSL_DURATION) { seek(0, true); return; }
    setStarted(true);
    setPlaying((p) => !p);
  };
  const cue = cueAt(time);
  const caption = cue.text ? captionTexts[CAPTION_INDEX.get(cue.start) ?? -1] ?? cue.text : "";
  const act = VSL_ACTS[cue.act];
  const showControls = !playing || active;
  const jump = (delta: number) => {
    const target = VSL_ACTS[Math.max(0, Math.min(VSL_ACTS.length - 1, cue.act + delta))];
    seek(target.start, true);
    wake();
  };

  return (
    <figure>
      <div ref={frame} className="group relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-obsidian sm:aspect-video"
        tabIndex={0} role="group" aria-label="VSL: A Revolução Laplace"
        onPointerMove={wake} onPointerDown={wake} onFocus={wake}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "k") { e.preventDefault(); toggle(); }
          if (e.key === "ArrowRight") seek(time + 5);
          if (e.key === "ArrowLeft") seek(time - 5);
        }}>
        {!started ? (
          editing ? (
            // No modo de edição a capa não inicia o vídeo: fica disponível para troca.
            <div className="absolute inset-0 flex items-center justify-center" data-edit-allow>
              <EditableImage assetKey="capa-vsl" src={cover} custom={coverCustom} alt="" className="absolute inset-0 h-full w-full object-cover" />
            </div>
          ) : (
            <button className="absolute inset-0 flex flex-col items-center justify-center" onClick={toggle} aria-label="Assistir à VSL">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <span className="light-sweep" />
              <span className="absolute flex h-16 w-16 items-center justify-center rounded-full border border-ivory/60 bg-obsidian/50 backdrop-blur-sm transition-transform duration-200 group-hover:scale-105">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="#f4f2ea" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
              </span>
              <span className="absolute top-[62%] text-[0.65rem] tracking-[0.42em] text-ivory sm:text-sm">PROJETO LAPLACE</span>
            </button>
          )
        ) : (
          <>
            {/* Com os controles ocultos, o primeiro toque só os traz de volta. */}
            <button className="absolute inset-0 flex items-center justify-center px-5 pb-24 pt-8 sm:pb-16" onClick={() => { if (playing && !active) wake(); else toggle(); }} aria-label={playing ? "Pausar" : "Reproduzir"}>
              <div key={visualKey(cue.visual)} className="fade-in flex w-full items-center justify-center"><Stage v={cue.visual} price={price} /></div>
            </button>
            {captions && caption && (
              <p className="pointer-events-none absolute inset-x-0 bottom-[4.6rem] mx-auto max-w-2xl px-4 text-center text-[0.8rem] leading-snug text-ivory sm:bottom-20 sm:text-base" aria-live="off">
                <span className="rounded bg-obsidian/80 box-decoration-clone px-2 py-0.5">{caption}</span>
              </p>
            )}
            <p className={`pointer-events-none absolute left-4 top-3 text-sm text-mute transition-opacity duration-300 ${showControls ? "" : "opacity-0"}`}>Ato {act.numeral}: {act.title}</p>
          </>
        )}

        {started && (
          <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-obsidian via-obsidian/90 to-transparent px-3 pb-2 pt-8 transition-opacity duration-300 sm:px-4 ${showControls ? "" : "pointer-events-none opacity-0"}`}>
            {/* Linha do tempo: um trecho por ato, proporcional à duração. */}
            <div className="relative h-5">
              <div className="absolute inset-x-0 top-2 flex h-1 gap-[3px]" aria-hidden="true">
                {VSL_ACTS.map((a) => {
                  const fill = Math.max(0, Math.min(1, (time - a.start) / (a.end - a.start)));
                  return (
                    <span key={a.numeral} className="relative h-full overflow-hidden rounded-full bg-line" style={{ flexGrow: a.end - a.start, flexBasis: 0 }}>
                      <span className="absolute inset-y-0 left-0 bg-gold" style={{ width: `${fill * 100}%` }} />
                    </span>
                  );
                })}
              </div>
              <input type="range" min={0} max={VSL_DURATION} step={0.5} value={time} onChange={(e) => { seek(Number(e.target.value)); wake(); }}
                className="absolute inset-0 h-5 w-full cursor-pointer opacity-0" aria-label="Posição" aria-valuetext={`${clock(time)}, ato ${act.numeral}: ${act.title}`} />
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              <button className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ivory hover:bg-surface" onClick={toggle} aria-label={playing ? "Pausar" : "Reproduzir"}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}</svg>
              </button>
              <button className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-mute hover:bg-surface hover:text-ivory disabled:opacity-30" onClick={() => jump(-1)} disabled={cue.act === 0} aria-label="Ato anterior">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 6h2v12H6zM20 6v12l-10-6z" /></svg>
              </button>
              <button className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-mute hover:bg-surface hover:text-ivory disabled:opacity-30" onClick={() => jump(1)} disabled={cue.act === VSL_ACTS.length - 1} aria-label="Próximo ato">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 6h2v12h-2zM4 6v12l10-6z" /></svg>
              </button>
              <span className="num ml-1 shrink-0 text-xs text-mute sm:text-sm">{clock(time)} / {clock(VSL_DURATION)}</span>
              <span className="flex-1" />
              <button className={`h-11 shrink-0 rounded-lg px-2 text-xs hover:bg-surface sm:text-sm ${captions ? "text-gold" : "text-mute"}`} aria-pressed={captions} onClick={() => setCaptions((c) => !c)}>Legendas</button>
              <button className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-surface ${sound ? "text-gold" : "text-mute"}`} aria-pressed={sound} aria-label={sound ? "Desativar som" : "Ativar som ambiente"} onClick={() => setSound((x) => !x)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z" />{sound ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
                </svg>
              </button>
              <button className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-mute hover:bg-surface hover:text-ivory" aria-label="Tela cheia"
                onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void frame.current?.requestFullscreen?.().catch(() => undefined); }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
              </button>
            </div>
          </div>
        )}
      </div>

      {showNote && (
        <figcaption className="mt-3 text-center text-sm text-mute">
          Animatic do roteiro aprovado, com a locução em legendas. A VSL filmada substitui este player quando estiver pronta.
        </figcaption>
      )}
    </figure>
  );
}
