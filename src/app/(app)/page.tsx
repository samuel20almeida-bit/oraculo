import Link from "next/link";
import { EnvBadge } from "@/components/EnvBadge";
import { OracleMark } from "@/components/OracleMark";
import { PerformanceCard } from "@/components/PerformanceCard";
import { formatGame, getModality } from "@/core/modalities";
import { dateTime, money } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { budgetStatus, listPredictions, performanceSummary, verifyChain } from "@/server/services";

export default async function CentralPage() {
  const user = await requireUser();
  const db = await getDb();
  const [perf, budget, ledger, recent] = await Promise.all([
    performanceSummary(db, user.id), budgetStatus(db, user), verifyChain(db, user.id), listPredictions(db, user.id, 3),
  ]);
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[28px] border border-line bg-surface px-6 pb-7 pt-8">
        <OracleMark size={220} className="pointer-events-none absolute -right-14 -top-10 opacity-25" />
        <p className="text-mute">Olá, {user.name.split(" ")[0]}.</p>
        <h1 className="mt-2 max-w-[14ch] text-[2.5rem] font-light leading-[1.05]">Além dos limites do acaso.</h1>
        <Link href="/consulta" className="btn btn-gold mt-7">Consultar o ORÁCULO</Link>
      </section>

      <section aria-labelledby="desempenho">
        <h2 id="desempenho" className="mb-3 text-xl">Desempenho contra o acaso</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {perf.map((s) => <PerformanceCard key={s.environment} s={s} />)}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link href="/orcamento" className="panel block hover:border-gold-deep">
          <h2 className="text-lg">Orçamento do mês</h2>
          {budget.limitCents === null ? (
            <p className="mt-2 text-mute">Sem limite definido. Defina quanto você aceita gastar.</p>
          ) : (
            <p className="mt-2"><span className="num text-2xl font-light">{money(budget.spentCents)}</span>
              <span className="text-mute"> de {money(budget.limitCents)}</span></p>
          )}
        </Link>
        <Link href="/historico" className="panel block hover:border-gold-deep">
          <h2 className="text-lg">Registro</h2>
          <p className="mt-2 text-mute">
            {ledger.records === 0 ? "Vazio." : ledger.ok
              ? `${ledger.records} registro(s) selado(s). A cadeia de hashes confere.`
              : "A cadeia de hashes não confere. O registro foi alterado fora do ORÁCULO."}
          </p>
        </Link>
      </section>

      <section aria-labelledby="recentes">
        <h2 id="recentes" className="mb-3 text-xl">Últimas consultas</h2>
        {recent.length === 0 ? (
          <p className="panel text-mute">Nenhuma consulta ainda. Escolha uma modalidade e receba suas primeiras dezenas.</p>
        ) : (
          <ul className="space-y-3">
            {recent.map((p) => {
              const m = getModality(p.modality_id);
              return (
                <li key={p.id}>
                  <Link href={`/revelacao/${p.id}`} className="panel block hover:border-gold-deep">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-lg">{m.name} <span className="num text-mute">nº {p.contest_number}</span></span>
                      <EnvBadge environment={p.environment} />
                    </div>
                    <p className="num mt-2 truncate text-gold">{formatGame(m, p.games[0])}</p>
                    <p className="mt-1 text-sm text-mute">
                      {p.games.length} jogo(s), {dateTime(p.generated_at)}
                      {p.performance ? `, melhor jogo com ${p.performance.bestHits} de ${p.performance.maxHits}` : ", aguardando sorteio"}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
