"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const KEY = "oraculo:boas-vindas";
const STEPS = [
  { icon: "simulacoes", title: "Escolha e simule", text: "Selecione a modalidade e inicie. A Sequência Laplace valida as regras, calcula o espaço de possibilidades e gera a combinação." },
  { icon: "analise-estatistica", title: "Veja a matemática", text: "Cada resultado traz a probabilidade exata e o passo a passo do cálculo. Tudo fica registrado no Histórico." },
  { icon: "assistente", title: "Explore", text: "Compare combinações, teste seus números contra milhares de sorteios e pergunte ao assistente o que quiser entender." },
];

const subscribe = () => () => undefined;
const seen = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return true; } };

/** Primeira visita: três telas curtas. Aparece uma vez por aparelho e pode ser pulada. */
export function Welcome() {
  const already = useSyncExternalStore(subscribe, seen, () => true);
  const [closed, setClosed] = useState(false);
  const [step, setStep] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  const open = !already && !closed;

  useEffect(() => {
    if (!open) return;
    dialog.current?.querySelector<HTMLButtonElement>("[data-primary]")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step]);

  function finish() {
    try { localStorage.setItem(KEY, "1"); } catch { /* armazenamento indisponível */ }
    setClosed(true);
  }

  if (!open) return null;
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  return (
    <div className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-obsidian/80 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="bv-titulo" ref={dialog}>
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6">
        <div key={step} className="rise-in">
          <img src={`/brand/icones/${s.icon}.svg`} alt="" width={44} height={44} />
          <p className="num mt-5 text-xs tracking-[0.14em] text-gold">{step + 1} DE {STEPS.length}</p>
          <h2 id="bv-titulo" className="mt-1 text-2xl font-light">{s.title}</h2>
          <p className="mt-2 min-h-[6.5rem] text-mute">{s.text}</p>
        </div>
        <div className="mt-2 flex items-center gap-1.5" aria-hidden="true">
          {STEPS.map((_, i) => <span key={i} className={`h-1 rounded-full transition-all duration-300 ${i === step ? "w-6 bg-gold" : "w-1.5 bg-line"}`} />)}
        </div>
        <div className="mt-5 flex gap-2.5">
          {!last && <button className="btn btn-secondary flex-1 border-line" onClick={finish}>Pular</button>}
          <button data-primary className="btn btn-primary flex-1" onClick={() => (last ? finish() : setStep(step + 1))}>{last ? "Começar" : "Continuar"}</button>
        </div>
      </div>
    </div>
  );
}
