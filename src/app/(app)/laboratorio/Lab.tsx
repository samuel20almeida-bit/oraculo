"use client";
import { useState } from "react";
import { BarChart, LineChart } from "@/components/Charts";
import type { AthenaReport } from "@/core/athena";
import type { PrecisionSweep } from "@/core/chronos";
import type { SensitivityReport } from "@/core/laplace";
import { api, decimal, epsilonLabel } from "@/lib/format";
import type { MonteCarloReport } from "@/core/montecarlo";
import type { ModelsLabResult } from "@/server/services";

type Experiment = "montecarlo" | "sensibilidade" | "precisao" | "hipoteses" | "modelos";
interface Result { montecarlo?: MonteCarloReport; sensitivity?: SensitivityReport; precision?: PrecisionSweep; hypotheses?: AthenaReport; models?: ModelsLabResult }

const EXPERIMENTS: { id: Experiment; tab: string; title: string; text: string; usesDataset: boolean }[] = [
  { id: "montecarlo", tab: "Monte Carlo", title: "Milhares de simulações independentes", usesDataset: false,
    text: "Cada simulação é comparada a um sorteio de referência. A distribuição dos acertos se aproxima da prevista pela matemática?" },
  { id: "sensibilidade", tab: "Caos", title: "Sensibilidade às condições iniciais", usesDataset: false,
    text: "Duas trajetórias de um sistema caótico começam quase idênticas. Quanto tempo até se tornarem irreconhecíveis?" },
  { id: "precisao", tab: "Medição", title: "Erro de medição × previsibilidade", usesDataset: false,
    text: "Num sorteio de brinquedo, totalmente simulado, quanto é preciso conhecer do início para antecipar o fim?" },
  { id: "hipoteses", tab: "Crenças", title: "Crenças populares contra o acaso", usesDataset: true,
    text: "Quatro crenças sobre sorteios, testadas em um histórico sintético." },
  { id: "modelos", tab: "Estratégias", title: "Estratégias de histórico contra o sorteio uniforme", usesDataset: true,
    text: "Números \"quentes\", \"atrasados\" e afins apostam vendo só o passado. Alguma supera o acaso?" },
];

const DATASETS = [
  { id: "controle-uniforme", label: "Sorteios uniformes (1.000, sintéticos)" },
  { id: "gemeo-digital", label: "Sistema caótico simulado (1.000)" },
];

const pValue = (p: number) => (p < 0.0001 ? "< 0,0001" : decimal(p, 4));

export function Lab({ modalities }: { modalities: { id: string; name: string }[] }) {
  const [experiment, setExperiment] = useState<Experiment>("montecarlo");
  const [modalityId, setModalityId] = useState(modalities[0].id);
  const [dataset, setDataset] = useState("controle-uniforme");
  const [epsilon, setEpsilon] = useState(1e-9);
  const [seed, setSeed] = useState("laplace");
  const [trials, setTrials] = useState(20000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const current = EXPERIMENTS.find((e) => e.id === experiment)!;

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setResult(await api<Result>("/api/lab", { method: "POST", body: { experiment, modalityId, dataset, epsilon, trials, seed: seed.trim() || "laplace" } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <div role="tablist" aria-label="Experimentos" className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1">
        {EXPERIMENTS.map((e) => (
          <button key={e.id} role="tab" aria-selected={experiment === e.id}
            className={`shrink-0 min-h-11 rounded-xl border px-4 transition-colors ${experiment === e.id ? "border-gold text-ivory" : "border-line text-mute"}`}
            onClick={() => { setExperiment(e.id); setResult(null); setError(null); }}>
            {e.tab}
          </button>
        ))}
      </div>

      <div className="panel space-y-4">
        <div>
          <h2 className="text-xl">{current.title}</h2>
          <p className="mt-1 text-mute">{current.text}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="lab-mod">Modalidade</label>
            <select id="lab-mod" className="field" value={modalityId} onChange={(e) => setModalityId(e.target.value)}>
              {modalities.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          {current.usesDataset && (
            <div>
              <label className="label" htmlFor="lab-ds">Histórico</label>
              <select id="lab-ds" className="field" value={dataset} onChange={(e) => setDataset(e.target.value)}>
                {DATASETS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </div>
          )}
          {experiment === "montecarlo" && (
            <div>
              <label className="label" htmlFor="lab-n">Simulações</label>
              <select id="lab-n" className="field num" value={trials} onChange={(e) => setTrials(Number(e.target.value))}>
                {[1000, 20000, 100000].map((n) => <option key={n} value={n}>{n.toLocaleString("pt-BR")}</option>)}
              </select>
            </div>
          )}
          {experiment === "sensibilidade" && (
            <div>
              <label className="label" htmlFor="lab-eps">Diferença inicial</label>
              <select id="lab-eps" className="field" value={epsilon} onChange={(e) => setEpsilon(Number(e.target.value))}>
                {[1e-12, 1e-9, 1e-6, 1e-3].map((e) => <option key={e} value={e}>{epsilonLabel(e)}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="lab-seed">Semente</label>
            <input id="lab-seed" className="field" value={seed} maxLength={40} onChange={(e) => setSeed(e.target.value)} />
          </div>
        </div>
        <button className="btn btn-primary" disabled={busy} onClick={run}>{busy ? "Executando…" : "Executar experimento"}</button>
        {error && <p role="alert" className="text-rubro">{error}</p>}
      </div>

      {result?.montecarlo && (() => {
        const r = result.montecarlo;
        const top = Math.max(...r.rows.map((x) => Math.max(x.observedShare, x.theoreticalShare)));
        const pct = (v: number) => `${decimal(v * 100, v < 0.001 ? 4 : 2)}%`;
        return (
          <div className="panel space-y-3">
            <h3 className="text-lg">Acertos em {r.trials.toLocaleString("pt-BR")} simulações</h3>
            <BarChart title="Distribuição dos acertos: observado e teórico" yLabel="parcela das simulações" max={Math.ceil(top * 10) / 10}
              format={(v) => `${decimal(v * 100, 0)}%`} valueName="observado" markName="teórico"
              bars={r.rows.filter((x) => x.theoreticalShare > 0.0005 || x.observed > 0).map((x) => ({ label: String(x.hits), value: x.observedShare, mark: x.theoreticalShare }))} />
            <table className="w-full text-left text-[0.95rem]">
              <thead className="text-sm text-mute"><tr><th className="py-1 font-normal">Acertos</th><th className="font-normal">Vezes</th><th className="font-normal">Observado</th><th className="font-normal">Teórico</th></tr></thead>
              <tbody className="num">
                {r.rows.map((x) => (
                  <tr key={x.hits} className="border-t border-line">
                    <td className="py-1.5">{x.hits}</td><td>{x.observed.toLocaleString("pt-BR")}</td><td>{pct(x.observedShare)}</td><td>{pct(x.theoreticalShare)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Média de {decimal(r.meanHits, 3)} acertos por simulação; a teoria prevê {decimal(r.theoreticalMean, 3)}.
              {r.pValue >= 0.01
                ? " A distribuição observada é compatível com a teórica."
                : " A distribuição observada se afastou da teórica além do esperado; repita com outra semente antes de concluir algo."}
            </p>
            <p className="num text-sm text-mute">Qui-quadrado {decimal(r.chiSquare)} com {r.degreesOfFreedom} grau(s) de liberdade, p = {pValue(r.pValue)}. Semente &quot;{r.seed}&quot;.</p>
          </div>
        );
      })()}

      {result?.sensitivity && (() => {
        const s = result.sensitivity;
        return (
          <div className="panel space-y-3">
            <h3 className="text-lg">Distância entre as duas trajetórias</h3>
            <LineChart title="Distância entre trajetórias ao longo do tempo" xLabel="tempo do simulador" yLabel="distância"
              points={s.curve.map((p) => ({ x: p.t, y: p.log10Distance }))}
              formatX={(v) => decimal(v, 0)} formatY={(v) => epsilonLabel(10 ** Math.round(v))} />
            <p>
              Uma diferença de {epsilonLabel(s.epsilon)} cresce cerca de {decimal(Math.exp(s.lambda), 1)} vezes a cada unidade de tempo
              (expoente de Lyapunov λ = {decimal(s.lambda, 3)}) e deixa de ser desprezível por volta de t = {decimal(s.horizon, 1)}.
              Depois disso, conhecer o início já não diz nada sobre o fim.
            </p>
          </div>
        );
      })()}

      {result?.precision && (() => {
        const s = result.precision;
        return (
          <div className="panel space-y-3">
            <h3 className="text-lg">Acertos médios por nível de erro na medição</h3>
            <BarChart title="Acertos médios por precisão" yLabel="acertos por jogo" max={s.maxHits} reference={s.chanceMeanHits}
              referenceLabel={`acaso: ${decimal(s.chanceMeanHits)}`} format={(v) => decimal(v, v % 1 ? 1 : 0)}
              bars={s.rows.map((r) => ({ label: epsilonLabel(r.epsilon), value: r.meanHits }))} />
            <table className="w-full text-left text-[0.95rem]">
              <thead className="text-sm text-mute"><tr><th className="py-1 font-normal">Erro</th><th className="font-normal">Acertos médios</th><th className="font-normal">Previsão exata</th></tr></thead>
              <tbody className="num">
                {s.rows.map((r) => (
                  <tr key={r.epsilon} className="border-t border-line">
                    <td className="py-1.5">{epsilonLabel(r.epsilon)}</td><td>{decimal(r.meanHits)} de {s.maxHits}</td><td>{decimal(r.exactRate * 100, 1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Só a medição exata, impossível fora da ficção, permite antecipar este sorteio de brinquedo. Com qualquer erro, o
              resultado cai até a linha do acaso. Num sorteio real ninguém mede o estado inicial: por isso o ORÁCULO apenas simula.
            </p>
          </div>
        );
      })()}

      {result?.hypotheses && (
        <div className="panel space-y-3">
          <h3 className="text-lg">{result.hypotheses.draws} sorteios analisados</h3>
          <p>{result.hypotheses.summary}</p>
          <ul className="space-y-3">
            {result.hypotheses.results.map((r) => (
              <li key={r.id} className="border-t border-line pt-3">
                <p>{r.hypothesis}</p>
                <p className={r.verdict === "eliminada" ? "text-mute" : "text-gold"}>
                  {r.verdict === "eliminada" ? "Eliminada: sem evidência." : "Desvio encontrado: replicar antes de concluir."}
                </p>
                <p className="num text-sm text-mute">{r.test}. Estatística {decimal(r.statistic)}, p = {pValue(r.pValue)} (limite {pValue(r.alpha)}). {r.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result?.models && (
        <div className="panel space-y-3">
          <h3 className="text-lg">Avaliação fora da amostra</h3>
          <p>{result.models.report.rationale}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-[0.95rem]">
              <thead className="text-sm text-mute">
                <tr><th className="py-1 font-normal">Modelo</th><th className="font-normal">Acertos</th><th className="font-normal">Acaso</th><th className="font-normal">z</th><th className="font-normal">p ajustado</th></tr>
              </thead>
              <tbody>
                {result.models.report.rows.map((r) => (
                  <tr key={r.modelId} className="border-t border-line">
                    <td className="py-1.5">{r.name}</td>
                    <td className="num">{decimal(r.meanHits, 3)}</td><td className="num">{decimal(r.chanceMeanHits, 3)}</td>
                    <td className="num">{decimal(r.z)}</td><td className="num">{r.verdict === "referencia" ? "referência" : pValue(r.pAdjusted)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-1 text-sm text-mute">
            {result.models.decisions.map((d) => <li key={d.modelVersion}><span className="text-ivory">{d.modelVersion}:</span> sem vantagem demonstrada.</li>)}
          </ul>
          <p className="text-sm text-mute">{result.models.report.rows[0].n} sorteios avaliados após {result.models.report.warmup} de aquecimento.</p>
        </div>
      )}
    </section>
  );
}
