import Link from "next/link";
import { EnvBadge } from "@/components/EnvBadge";
import { Sphere } from "@/components/Sphere";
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
      <section className="text-center">
        <p className="text-mute">Olá, {user.name.split(" ")[0]}.</p>
        <h1 className="mt-1 text-[2.5rem] font-light leading-[1.15] tracking-tight sm:text-6xl">Além dos limites do acaso.</h1>
        <Sphere className="mx-auto -my-2 w-[min(78vw,320px)]" />
        <Link href="/consulta" className="btn btn-primary w-full max-w-sm">Nova simulação</Link>
        <div className="mx-auto mt-3 grid max-w-sm grid-cols-2 gap-3">
          <Link href="/historico" className="btn btn-secondary">Histórico</Link>
          <Link href="/laboratorio" className="btn btn-secondary">Laboratório</Link>
        </div>
      </section>

      <section aria-labelledby="desempenho">
        <h2 id="desempenho" className="mb-3 text-xl">Desempenho contra o acaso</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {perf.map((s) => <PerformanceCard key={s.environment} s={s} />)}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link href="/orcamento" className="panel block hover:border-gold">
          <h2 className="text-lg">Orçamento do mês</h2>
          {budget.limitCents === null ? (
            <p className="mt-2 text-mute">Sem limite definido. Defina quanto você aceita gastar.</p>
          ) : (
            <p className="mt-2"><span className="num text-2xl font-light">{money(budget.spentCents)}</span>
              <span className="text-mute"> de {money(budget.limitCents)}</span></p>
          )}
        </Link>
        <Link href="/historico" className="panel block hover:border-gold">
          <h2 className="text-lg">Registro</h2>
          <p className="mt-2 text-mute">
            {ledger.records === 0 ? "Vazio." : ledger.ok
              ? `${ledger.records} registro(s) selado(s). A cadeia de hashes confere.`
              : "A cadeia de hashes não confere. O registro foi alterado fora do ORÁCULO."}
          </p>
        </Link>
      </section>

      <section aria-labelledby="recentes">
        <h2 id="recentes" className="mb-3 text-xl">Últimas simulações</h2>
        {recent.length === 0 ? (
          <p className="panel text-mute">Nenhuma simulação ainda. Escolha uma modalidade para gerar a primeira combinação.</p>
        ) : (
          <ul className="space-y-3">
            {recent.map((p) => {
              const m = getModality(p.modality_id);
              return (
                <li key={p.id}>
                  <Link href={`/revelacao/${p.id}`} className="panel block hover:border-gold">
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
