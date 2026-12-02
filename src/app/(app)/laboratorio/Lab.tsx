"use client";
import { useState } from "react";
import { BarChart, LineChart } from "@/components/Charts";
import type { AthenaReport } from "@/core/athena";
import type { PrecisionSweep } from "@/core/chronos";
import type { SensitivityReport } from "@/core/laplace";
import { api, decimal, epsilonLabel } from "@/lib/format";
import type { ModelsLabResult } from "@/server/services";

type Experiment = "sensibilidade" | "precisao" | "hipoteses" | "modelos";
interface Result { sensitivity?: SensitivityReport; precision?: PrecisionSweep; hypotheses?: AthenaReport; models?: ModelsLabResult }

const EXPERIMENTS: { id: Experiment; core: string; title: string; text: string; usesDataset: boolean }[] = [
  { id: "sensibilidade", core: "Laplace", title: "Sensibilidade às condições iniciais", usesDataset: false,
    text: "Duas trajetórias do simulador começam quase idênticas. Quanto tempo até se tornarem irreconhecíveis?" },
  { id: "precisao", core: "Chronos", title: "Precisão da medição × acertos", usesDataset: false,
    text: "200 concursos simulados para cada nível de erro na medição do estado inicial." },
  { id: "hipoteses", core: "Athena", title: "Hipóteses contra o acaso", usesDataset: true,
    text: "Quatro crenças populares sobre sorteios, testadas em um histórico." },
  { id: "modelos", core: "Quantum e Evolution", title: "Modelos contra a amostragem uniforme", usesDataset: true,
    text: "Cada modelo aposta vendo só o passado. O resultado fica gravado no histórico de avaliações." },
];

const DATASETS = [
  { id: "gemeo-digital", label: "Gêmeo digital (1.000 sorteios simulados)" },
  { id: "controle-uniforme", label: "Controle uniforme (1.000 sorteios aleatórios)" },
  { id: "oficial", label: "Resultados oficiais apurados neste ORÁCULO" },
];

const pValue = (p: number) => (p < 0.0001 ? "< 0,0001" : decimal(p, 4));

export function Lab({ modalities }: { modalities: { id: string; name: string }[] }) {
  const [experiment, setExperiment] = useState<Experiment>("sensibilidade");
  const [modalityId, setModalityId] = useState(modalities[0].id);
  const [dataset, setDataset] = useState("gemeo-digital");
  const [epsilon, setEpsilon] = useState(1e-9);
  const [seed, setSeed] = useState("laplace");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const current = EXPERIMENTS.find((e) => e.id === experiment)!;

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setResult(await api<Result>("/api/lab", { method: "POST", body: { experiment, modalityId, dataset, epsilon, seed: seed.trim() || "laplace" } }));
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
            {e.core}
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
              Só a medição exata, impossível fora da ficção, garante a previsão. Com erro, o desempenho cai até a linha do acaso.
              Num globo real ninguém mede o estado inicial: por isso o ambiente real usa apenas sorteio uniforme.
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
            {result.models.decisions.map((d) => <li key={d.modelVersion}><span className="text-ivory">{d.modelVersion}:</span> {d.promote ? "promoção recomendada para revisão. " : "mantido em teste. "}{d.reason}</li>)}
          </ul>
          <p className="text-sm text-mute">{result.models.report.rows[0].n} sorteios avaliados após {result.models.report.warmup} de aquecimento. Avaliação gravada no histórico.</p>
        </div>
      )}
    </section>
  );
}
