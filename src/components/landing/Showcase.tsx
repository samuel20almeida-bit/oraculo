"use client";
import { useEffect, useState } from "react";
import { OracleMark } from "@/components/OracleMark";
import { Sphere } from "@/components/Sphere";
import { COMBINATION_EXAMPLE } from "@/content/campanha";

/** Seção 03: mockups animados do aplicativo, um por recurso. */
const FEATURES = [
  { id: "sequencia", icon: "simbolo", name: "Sequência Laplace", text: "Quatro estágios conduzem cada simulação, da validação das regras à revelação." },
  { id: "simulacoes", icon: "icones/simulacoes", name: "Simulações matemáticas", text: "O espaço de possibilidades e a probabilidade de cada resultado, calculados com exatidão." },
  { id: "assistente", icon: "icones/assistente", name: "Assistente Oráculo", text: "Explica cada número em linguagem simples." },
  { id: "historico", icon: "icones/historico", name: "Histórico", text: "Cada combinação fica registrada com data, identificador e probabilidade." },
  { id: "comparador", icon: "icones/comparador", name: "Comparador de resultados", text: "Coloca duas simulações lado a lado e mostra o que têm em comum." },
  { id: "laboratorio", icon: "icones/analise-estatistica", name: "Laboratório de probabilidades", text: "Milhares de simulações para ver a teoria acontecer." },
] as const;
type FeatureId = (typeof FEATURES)[number]["id"];

const STAGES = ["I · LAPLACE", "II · CHRONOS", "III · HORIZON", "IV · VERITAS"];

function useTick(ms: number, max: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setN((x) => (x + 1) % max), ms);
    return () => clearInterval(id);
  }, [ms, max]);
  return n;
}

function SequenceMock() {
  const n = useTick(1700, 5);
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <Sphere stage={n + 1} className="w-[82%]" />
      <p className="num text-[0.62rem] tracking-[0.12em] text-gold">{n < 4 ? `ESTÁGIO ${STAGES[n]}` : "SIMULAÇÃO CONCLUÍDA"}</p>
    </div>
  );
}

function Combo({ nums, common }: { nums: string[]; common?: Set<string> }) {
  return (
    <p className="num whitespace-nowrap text-[0.78rem] text-ivory">
      {nums.map((x, i) => <span key={x} className={common?.has(x) ? "text-gold" : ""}>{i > 0 && <span className="mx-[0.18em] text-mute">·</span>}{x}</span>)}
    </p>
  );
}

function MathMock() {
  return (
    <div className="flex h-full flex-col justify-center gap-4 text-center">
      <div><p className="text-[0.62rem] text-mute">Combinações possíveis</p><p className="num text-sm text-ivory">C(60, 6) = 50.063.860</p></div>
      <div className="fade-in rounded-xl border border-line bg-surface py-4"><Combo nums={COMBINATION_EXAMPLE} /><p className="mt-1.5 text-[0.62rem] text-mute">Combinação simulada</p></div>
      <div><p className="text-[0.62rem] text-mute">Probabilidade teórica</p><p className="num text-sm text-ivory">1 em 50.063.860</p></div>
    </div>
  );
}

function AssistantMock() {
  const n = useTick(2600, 3);
  return (
    <div className="flex h-full flex-col justify-end gap-2 text-[0.7rem] leading-snug">
      <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-raised px-3 py-2 text-ivory">O que significa 1 em 50.063.860?</p>
      {n >= 1 && <p className="fade-in max-w-[90%] rounded-2xl rounded-bl-sm border border-line px-3 py-2 text-mute">É o total de combinações de 6 números entre 60. Cada uma tem a mesma chance.</p>}
      {n >= 2 && <p className="fade-in ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-raised px-3 py-2 text-ivory">E a minha combinação?</p>}
      <p className={`max-w-[60%] rounded-2xl rounded-bl-sm border border-line px-3 py-2 text-mute ${n === 2 ? "caret" : "invisible"}`}>Analisando</p>
    </div>
  );
}

function HistoryMock() {
  const rows = [["LPX-7K2M-9QAD", COMBINATION_EXAMPLE], ["LPX-B4XT-22PE", ["07", "12", "19", "36", "41", "49"]], ["LPX-R9DW-6HNC", ["03", "09", "18", "27", "34", "60"]]] as const;
  return (
    <ul className="flex h-full flex-col justify-center gap-2">
      {rows.map(([code, nums], i) => (
        <li key={code} className="fade-in rounded-xl border border-line bg-surface px-2 py-2.5 text-center" style={{ animationDelay: `${i * 180}ms` }}>
          <Combo nums={[...nums]} />
          <p className="num mt-1 text-[0.58rem] text-mute">{code} · simulada</p>
        </li>
      ))}
    </ul>
  );
}

function CompareMock() {
  const a = COMBINATION_EXAMPLE, b = ["04", "09", "17", "30", "41", "52"];
  const common = new Set(a.filter((x) => b.includes(x)));
  return (
    <div className="flex h-full flex-col justify-center gap-3 text-center">
      <div className="rounded-xl border border-line bg-surface py-3"><p className="mb-1 text-[0.58rem] text-mute">Simulação A</p><Combo nums={a} common={common} /></div>
      <div className="rounded-xl border border-line bg-surface py-3"><p className="mb-1 text-[0.58rem] text-mute">Simulação B</p><Combo nums={b} common={common} /></div>
      <p className="fade-in text-[0.72rem] text-ivory"><span className="num text-gold">{common.size}</span> números em comum</p>
    </div>
  );
}

function LabMock() {
  // Distribuição teórica de acertos (Mega-Sena): 0, 1, 2 e 3 acertos.
  const bars = [0.5156, 0.3790, 0.0948, 0.0099];
  return (
    <div className="flex h-full flex-col justify-center">
      <p className="mb-3 text-center text-[0.62rem] text-mute">Acertos em 20.000 simulações</p>
      <div className="flex h-32 items-end justify-center gap-4 border-b border-line">
        {bars.map((v, i) => <div key={i} className="bar-grow w-7 rounded-t bg-gold" style={{ height: `${Math.max(2, v * 180)}%`, maxHeight: "100%", animationDelay: `${i * 120}ms` }} />)}
      </div>
      <div className="num mt-1 flex justify-center gap-4 text-[0.62rem] text-mute">{bars.map((_, i) => <span key={i} className="w-7 text-center">{i}</span>)}</div>
    </div>
  );
}

const MOCKS: Record<FeatureId, () => React.ReactNode> = {
  sequencia: SequenceMock, simulacoes: MathMock, assistente: AssistantMock, historico: HistoryMock, comparador: CompareMock, laboratorio: LabMock,
};

export function Showcase({ initial }: { initial?: string }) {
  // Sem recurso selecionado, o smartphone mostra o render oficial (combinação simulada).
  const [active, setActive] = useState<FeatureId | null>(FEATURES.some((f) => f.id === initial) ? (initial as FeatureId) : null);
  const Mock = active ? MOCKS[active] : null;
  return (
    <div className="grid items-center gap-6 md:grid-cols-[auto_1fr] md:gap-4">
      <div className="-mx-6 flex justify-center overflow-hidden md:mx-0">
        <div className="relative w-[420px] shrink-0" role="img"
          aria-label={active ? `Tela do aplicativo: ${FEATURES.find((f) => f.id === active)!.name}` : "O aplicativo ORÁCULO exibindo uma combinação simulada: 04, 11, 17, 28, 33, 52"}>
          {/* Render oficial do smartphone (kit de referências da PV). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/arte/smartphone.webp" width={800} height={941} alt="" loading="lazy" className="art-fade w-full" />
          {/* A tela animada ocupa exatamente a área de tela do aparelho no render. */}
          {Mock && (
            <div className="fade-in absolute flex flex-col overflow-hidden rounded-[26px] bg-[#070707] px-3 pb-3 pt-4" style={{ left: "26.2%", right: "25.6%", top: "7.2%", bottom: "9.1%" }}>
              <div className="flex items-center justify-center gap-1.5 pb-2"><OracleMark size={16} /><span className="text-[0.6rem] tracking-[0.24em] text-ivory">ORÁCULO</span></div>
              <div key={active} className="min-h-0 flex-1"><Mock /></div>
              <p className="pt-1 text-center text-[0.5rem] tracking-[0.3em] text-mute">DEMONSTRAÇÃO</p>
            </div>
          )}
        </div>
      </div>
      <div role="tablist" aria-label="Recursos do ORÁCULO" className="grid gap-2 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
        {FEATURES.map((f) => (
          <button key={f.id} role="tab" aria-selected={active === f.id} onClick={() => setActive((cur) => (cur === f.id ? null : f.id))}
            className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors ${active === f.id ? "border-gold bg-surface" : "border-line hover:border-mute"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/brand/${f.icon}.svg`} width={28} height={28} alt="" className="mt-0.5 shrink-0" />
            <span>
              <span className="block text-ivory">{f.name}</span>
              <span className="mt-0.5 block text-sm leading-snug text-mute">{f.text}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
