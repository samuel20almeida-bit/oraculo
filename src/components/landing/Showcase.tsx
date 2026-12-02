"use client";
import { useEffect, useState } from "react";
import { OracleMark } from "@/components/OracleMark";
import { Sphere } from "@/components/Sphere";
import { COMBINATION_EXAMPLE } from "@/content/campanha";

/** Seção 03: mockups animados do aplicativo, um por recurso. */
const FEATURES = [
  { id: "sequencia", name: "Sequência Laplace", text: "Quatro estágios conduzem cada simulação, da validação das regras à revelação." },
  { id: "simulacoes", name: "Simulações matemáticas", text: "O espaço de possibilidades e a probabilidade de cada resultado, calculados com exatidão." },
  { id: "assistente", name: "Assistente Oráculo", text: "Explica cada número em linguagem simples." },
  { id: "historico", name: "Histórico", text: "Cada combinação fica registrada com data, identificador e probabilidade." },
  { id: "comparador", name: "Comparador de resultados", text: "Coloca duas simulações lado a lado e mostra o que têm em comum." },
  { id: "laboratorio", name: "Laboratório de probabilidades", text: "Milhares de simulações para ver a teoria acontecer." },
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
    <p className="num whitespace-nowrap text-[0.95rem] text-ivory">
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
        <li key={code} className="fade-in rounded-xl border border-line bg-surface px-3 py-2.5" style={{ animationDelay: `${i * 180}ms` }}>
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
  const [active, setActive] = useState<FeatureId>(FEATURES.some((f) => f.id === initial) ? (initial as FeatureId) : "sequencia");
  const Mock = MOCKS[active];
  return (
    <div className="grid items-center gap-10 md:grid-cols-[auto_1fr]">
      <div className="mx-auto w-[236px] shrink-0 rounded-[38px] border border-gold/40 bg-obsidian p-2.5 shadow-[0_30px_80px_-30px_rgb(217_188_117/.45)]" role="img" aria-label={`Tela do aplicativo: ${FEATURES.find((f) => f.id === active)!.name}`}>
        <div className="flex h-[460px] flex-col rounded-[30px] border border-line bg-[#080808] px-3.5 pb-4 pt-3">
          <div className="mx-auto mb-2 h-1 w-14 rounded-full bg-line" />
          <div className="flex items-center justify-center gap-1.5 pb-2"><OracleMark size={16} /><span className="text-[0.6rem] tracking-[0.24em] text-ivory">ORÁCULO</span></div>
          <div key={active} className="min-h-0 flex-1"><Mock /></div>
        </div>
      </div>
      <div role="tablist" aria-label="Recursos do ORÁCULO" className="grid gap-2 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
        {FEATURES.map((f) => (
          <button key={f.id} role="tab" aria-selected={active === f.id} onClick={() => setActive(f.id)}
            className={`rounded-2xl border p-4 text-left transition-colors ${active === f.id ? "border-gold bg-surface" : "border-line hover:border-mute"}`}>
            <span className="block text-ivory">{f.name}</span>
            <span className="mt-0.5 block text-sm leading-snug text-mute">{f.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
