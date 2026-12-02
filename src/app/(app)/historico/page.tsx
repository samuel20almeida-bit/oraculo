import Link from "next/link";
import { EnvBadge } from "@/components/EnvBadge";
import { PerformanceCard } from "@/components/PerformanceCard";
import { formatGame, getModality } from "@/core/modalities";
import { dateTime } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { listPredictions, performanceSummary, verifyChain } from "@/server/services";

export const metadata = { title: "Histórico" };

export default async function HistoricoPage() {
  const user = await requireUser();
  const db = await getDb();
  const [perf, ledger, records] = await Promise.all([performanceSummary(db, user.id), verifyChain(db, user.id), listPredictions(db, user.id, 200)]);
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-light">Histórico</h1>
        <p className="mt-2 text-mute">
          Toda combinação é registrada antes do sorteio e não pode ser editada nem apagada. Acertos e erros aparecem por igual.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {perf.map((s) => <PerformanceCard key={s.environment} s={s} />)}
      </div>

      <p className={`rounded-2xl border px-4 py-3 ${ledger.ok ? "border-line text-mute" : "border-rubro text-rubro"}`}>
        {ledger.ok
          ? `Integridade verificada agora: ${ledger.records} registro(s), cadeia de hashes íntegra.`
          : `Integridade violada no registro ${ledger.brokenAt}. Os dados foram alterados fora do ORÁCULO.`}
      </p>

      {records.length === 0 ? (
        <div className="panel">
          <p className="text-mute">Nenhuma combinação registrada.</p>
          <Link href="/consulta" className="btn btn-gold mt-4">Consultar o ORÁCULO</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {records.map((p) => {
            const m = getModality(p.modality_id);
            return (
              <li key={p.id}>
                <Link href={`/revelacao/${p.id}`} className="panel block hover:border-gold-deep">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg">{m.name} <span className="num text-mute">nº {p.contest_number}</span></span>
                    <EnvBadge environment={p.environment} />
                  </div>
                  <ol className="num mt-2 space-y-0.5 text-gold">
                    {p.games.slice(0, 3).map((g, i) => <li key={i} className="truncate">{formatGame(m, g)}</li>)}
                  </ol>
                  {p.games.length > 3 && <p className="text-sm text-mute">e mais {p.games.length - 3} jogo(s)</p>}
                  <p className="mt-2 text-sm text-mute">
                    Gerado em {dateTime(p.generated_at)} por {p.model_version}.{" "}
                    {p.performance
                      ? `Apurado: melhor jogo com ${p.performance.bestHits} de ${p.performance.maxHits}; média ${p.performance.meanHits.toFixed(2)} (acaso ${p.performance.chanceMeanHits.toFixed(2)}).`
                      : `Sorteio em ${dateTime(p.draw_at)}.`}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
