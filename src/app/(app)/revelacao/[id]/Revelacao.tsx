"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Dezenas } from "@/components/Dezenas";
import { EnvBadge } from "@/components/EnvBadge";
import { LaplaceSequence } from "@/components/LaplaceSequence";
import { formatGame, type Modality } from "@/core/modalities";
import { api, dateLong, dateTime, decimal, epsilonLabel, money } from "@/lib/format";
import type { PredictionRow } from "@/server/services";

export type PredictionView = Omit<PredictionRow, "generated_at" | "draw_at" | "scored_at"> & { generated_at: string; draw_at: string; scored_at: string | null };

const METHOD: Record<string, string> = {
  "amostragem-uniforme": "Sorteio uniforme",
  "modelo-ponderado": "Modelo ponderado",
  "causal-trajetoria-central": "Trajetória central",
  "causal-ensemble": "Variante do ensemble",
  "complemento-uniforme": "Complemento uniforme",
};

export function Revelacao({ prediction: p, modality: m, play, drawPassed }: { prediction: PredictionView; modality: Modality; play: boolean; drawPassed: boolean }) {
  const router = useRouter();
  const [playing, setPlaying] = useState(play);
  const [justRevealed, setJustRevealed] = useState(play);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = useCallback(() => { setPlaying(false); window.history.replaceState(null, "", window.location.pathname); }, []);

  const real = p.environment === "real";
  const resolved = p.contest_status === "apurado" && p.result;
  const text = [`${m.name} · concurso ${p.contest_number}`, `Tipo: ${real ? "combinação simulada" : "previsão ficcional (universo simulado)"}`, "",
    ...p.games.map((g, i) => `Jogo ${String(i + 1).padStart(2, "0")}: ${formatGame(m, g)}`)].join("\n");

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function resolve(result?: number[][][]) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/contests/${p.contest_id}/resolve`, { method: "POST", body: { result } });
      setJustRevealed(false);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function submitManual(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parse = (v: FormDataEntryValue | null) => String(v ?? "").split(/[^\d]+/).filter(Boolean).map(Number);
    resolve(Array.from({ length: m.drawsPerContest }, (_, d) => m.pools.map((pool) => parse(f.get(`d${d}-${pool.id}`)))));
  }

  return (
    <div className="space-y-6">
      {playing && <LaplaceSequence steps={p.meta.pipeline} recordHash={p.record_hash} onDone={done} />}

      <header>
        <EnvBadge environment={p.environment} />
        <p className="mt-4 text-sm text-mute">{real ? "Resultado da simulação" : "Previsão no universo simulado"}</p>
        <h1 className="text-3xl font-light">{m.name} <span className="num text-mute">nº {p.contest_number}</span></h1>
        <p className="mt-1 text-mute">
          {real ? "Sorteio" : "Sorteio simulado"} em {dateLong(p.draw_at)}
        </p>
      </header>

      <p className={`rounded-xl border border-line bg-surface px-4 py-3 text-[0.95rem] leading-snug`}>{p.meta.disclaimer}</p>

      {!playing && (
        <ol className="space-y-3">
          {p.games.map((g, i) => {
            const score = p.performance?.scores[i];
            return (
              <li key={i} className="panel">
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <h2 className="text-lg">Jogo <span className="num">{String(i + 1).padStart(2, "0")}</span></h2>
                  <span className="text-sm text-mute">
                    {score ? `${score.best} de ${p.performance!.maxHits} acertos` : METHOD[p.meta.gameMethods[i]] ?? ""}
                  </span>
                </div>
                <Dezenas modality={m} game={g} animate={justRevealed} animateFrom={i * 220}
                  drawn={resolved ? p.result![score && score.hits.length > 1 ? score.hits.findIndex((h) => h[0] === score.best) : 0] : undefined} />
              </li>
            );
          })}
        </ol>
      )}

      <p className="confirm">Registro salvo</p>

      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" onClick={copy}>{copied ? "Jogos copiados" : "Copiar jogos"}</button>
        <Link href="/consulta" className="btn btn-secondary">Nova simulação</Link>
        <Link href="/historico" className="btn btn-secondary">Ver histórico</Link>
      </div>

      <section className="panel space-y-3" aria-labelledby="apuracao">
        <h2 id="apuracao" className="text-xl">Apuração</h2>
        {resolved ? (
          <>
            {p.result!.map((draw, d) => (
              <div key={d}>
                <p className="mb-2 text-sm text-mute">
                  {m.drawsPerContest > 1 ? `${d + 1}º sorteio` : "Resultado"}
                  {p.result_source === "simulador" ? " do simulador" : p.result_source === "oficial-api" ? " oficial (API do operador)" : " oficial (digitado)"}
                </p>
                <p className="num text-lg text-gold">{formatGame(m, draw)}</p>
              </div>
            ))}
            {p.performance && (
              <p>
                Média de <span className="num">{decimal(p.performance.meanHits)}</span> acertos por jogo; o acaso puro daria{" "}
                <span className="num">{decimal(p.performance.chanceMeanHits)}</span>. Melhor jogo: {p.performance.bestHits} de {p.performance.maxHits}.
              </p>
            )}
          </>
        ) : !real ? (
          <>
            <p className="text-mute">O concurso simulado está aberto. Avance o relógio do simulador para executar o sorteio e conferir a previsão.</p>
            <button className="btn btn-secondary" disabled={busy} onClick={() => resolve()}>{busy ? "Executando…" : "Executar o sorteio simulado"}</button>
          </>
        ) : !drawPassed ? (
          <p className="text-mute">Aguardando o sorteio. Depois dele, volte aqui para registrar o resultado oficial e comparar com o acaso.</p>
        ) : (
          <form onSubmit={submitManual} className="space-y-3">
            <p className="text-mute">O sorteio já ocorreu. O ORÁCULO tenta buscar o resultado no operador; se não conseguir, usa as dezenas que você informar.</p>
            {Array.from({ length: m.drawsPerContest }, (_, d) => m.pools.map((pool) => (
              <div key={`${d}-${pool.id}`}>
                <label className="label" htmlFor={`d${d}-${pool.id}`}>
                  {m.drawsPerContest > 1 ? `${d + 1}º sorteio: ` : ""}{pool.label} sorteados ({pool.drawn})
                </label>
                <input className="field num" id={`d${d}-${pool.id}`} name={`d${d}-${pool.id}`} inputMode="numeric" placeholder="Separados por espaço" />
              </div>
            )))}
            <button className="btn btn-secondary" disabled={busy}>{busy ? "Apurando…" : "Apurar concurso"}</button>
          </form>
        )}
        {error && <p role="alert" className="text-rubro">{error}</p>}
      </section>

      <section className="panel" aria-labelledby="registro">
        <h2 id="registro" className="text-xl">Registro</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[0.95rem]">
          <dt className="text-mute">Gerado em</dt><dd className="num">{dateTime(p.generated_at)}</dd>
          <dt className="text-mute">Modelo</dt><dd>{p.model_version}</dd>
          <dt className="text-mute">Método</dt><dd>{p.method}</dd>
          {p.meta.ensemble && (<>
            <dt className="text-mute">Ensemble</dt>
            <dd>{p.meta.ensemble.members} trajetória(s), precisão {epsilonLabel(p.meta.ensemble.epsilon)}, concordância de {decimal(p.meta.ensemble.agreement * 100, 0)}%</dd>
          </>)}
          {real && <><dt className="text-mute">Custo estimado</dt><dd className="num">{p.meta.costCurrency === "BRL" ? money(p.cost_cents) : "fora do orçamento em reais"}</dd></>}
          <dt className="text-mute">Hash</dt><dd className="hash">{p.record_hash}</dd>
          <dt className="text-mute">Anterior</dt><dd className="hash">{p.prev_hash}</dd>
        </dl>
        <details className="mt-4">
          <summary className="cursor-pointer text-mute hover:text-ivory">Etapas do processamento</summary>
          <ol className="mt-3 space-y-2 text-sm">
            {p.meta.pipeline.map((s) => (
              <li key={s.step}><span className="text-ivory">{s.step}. {s.label}.</span> <span className="text-mute">{s.detail}</span></li>
            ))}
          </ol>
        </details>
      </section>
    </div>
  );
}
