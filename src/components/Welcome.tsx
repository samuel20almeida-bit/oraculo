"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const KEY = "oraculo:boas-vindas";
const STEPS = [
  { icon: "comparador", title: "Monte o bolão", text: "Diga quantas pessoas e quanto cada uma põe. O ORÁCULO calcula os jogos que esse valor paga, nenhum repetido, e guarda cotas e pagamentos." },
  { icon: "controle-orcamento", title: "Mande o link no grupo", text: "Todo mundo vê a mesma tela: quem entrou, quem pagou e quais jogos foram feitos. Depois do sorteio, tudo é conferido e o prazo de resgate é lembrado." },
  { icon: "historico", title: "Consulte os concursos", text: "Estatísticas de todos os sorteios da Mega-Sena, da Lotofácil e da Quina, e os seus números contra os resultados reais." },
  { icon: "simulacoes", title: "Simule", text: "Escolha a modalidade e inicie a Sequência Laplace. Cada combinação vem com a probabilidade exata e fica guardada no Histórico." },
];

const subscribe = () => () => undefined;
const seen = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return true; } };

/**
 * Apresentação do aplicativo em quatro telas curtas. Aparece na primeira visita
 * (uma vez por aparelho), pode ser pulada e pode ser revista por Minha conta (`force`).
 */
export function Welcome({ firstName, force = false }: { firstName?: string; force?: boolean }) {
  const already = useSyncExternalStore(subscribe, seen, () => true);
  const [closed, setClosed] = useState(false);
  const [step, setStep] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  const open = (force || !already) && !closed;

  const finish = useCallback(() => {
    try { localStorage.setItem(KEY, "1"); } catch { /* armazenamento indisponível */ }
    setClosed(true);
    // Vindo de "Rever a apresentação": tira o parâmetro do endereço para ela não reabrir ao recarregar.
    if (force) window.history.replaceState(null, "", "/");
  }, [force]);

  useEffect(() => {
    if (!open) return;
    dialog.current?.querySelector<HTMLButtonElement>("[data-primary]")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step, finish]);

  if (!open) return null;
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  return (
    <div className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-obsidian/80 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="bv-titulo" ref={dialog}>
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6">
        <div key={step} className="rise-in">
          <img src={`/brand/icones/${s.icon}.svg`} alt="" width={44} height={44} />
          <p className="num mt-5 text-xs tracking-[0.14em] text-gold">{step + 1} DE {STEPS.length}</p>
          {step === 0 && firstName && <p className="mt-1 text-mute">Boas-vindas, {firstName}.</p>}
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
