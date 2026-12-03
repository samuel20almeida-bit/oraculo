import { splitByQuotas } from "@/core/bets";
import { dateTime, money } from "@/lib/format";
import type { SyndicateDetail } from "@/server/bets";

const pct = (f: number) => `${(f * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

/** Números do bolão: cotas, pagamentos e a parte de cada um no prêmio. Só leitura. */
export function SyndicateTotals({ s }: { s: SyndicateDetail }) {
  const quotas = s.members.reduce((n, m) => n + m.quotas, 0);
  const paid = s.members.filter((m) => m.paid).reduce((n, m) => n + m.quotas, 0);
  const spent = s.bets.reduce((n, b) => n + (b.costCents ?? 0), 0);
  return (
    <dl className="panel grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[0.95rem]">
      <dt className="text-mute">Cotas</dt><dd className="num text-right">{quotas}</dd>
      <dt className="text-mute">Cotas pagas</dt><dd className={`num text-right ${quotas > 0 && paid === quotas ? "text-verde" : ""}`}>{paid} de {quotas}</dd>
      {s.quotaCents !== null && (<>
        <dt className="text-mute">Arrecadado</dt><dd className="num text-right">{money(paid * s.quotaCents)} <span className="text-mute">de {money(quotas * s.quotaCents)}</span></dd>
      </>)}
      {s.bets.length > 0 && (<><dt className="text-mute">Valor dos jogos registrados</dt><dd className="num text-right">{money(spent)}</dd></>)}
      {s.prizeCents !== null && (<><dt className="text-mute">Prêmio informado</dt><dd className="num text-right text-gold">{money(s.prizeCents)}</dd></>)}
    </dl>
  );
}

/** Tabela de participantes para a página de consulta. */
export function MemberTable({ s }: { s: SyndicateDetail }) {
  const shares = splitByQuotas(s.members.map((m) => m.quotas), s.prizeCents ?? 0);
  return (
    <table className="w-full text-left text-[0.95rem]">
      <caption className="sr-only">Participantes, cotas, pagamento e parte no prêmio</caption>
      <thead className="text-sm text-mute">
        <tr><th className="py-1 font-normal">Participante</th><th className="pl-3 text-right font-normal">Cotas</th><th className="pl-3 text-right font-normal">Parte</th>{s.prizeCents !== null && <th className="pl-3 text-right font-normal">No prêmio</th>}</tr>
      </thead>
      <tbody>
        {s.members.map((m, i) => (
          <tr key={m.id} className="border-t border-line align-top">
            <td className="py-2">
              {m.name}
              <span className={`block text-sm ${m.paid ? "text-mute" : "text-rubro"}`}>{m.paid ? `Pagou${m.paidAt ? ` em ${dateTime(m.paidAt)}` : ""}` : "Não pagou"}</span>
            </td>
            <td className="num py-2 pl-3 text-right">{m.quotas}</td>
            <td className="num whitespace-nowrap py-2 pl-3 text-right">{pct(shares[i].fraction)}</td>
            {s.prizeCents !== null && <td className="num whitespace-nowrap py-2 pl-3 text-right text-gold">{money(shares[i].cents)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function EventLog({ s }: { s: SyndicateDetail }) {
  return (
    <ol className="space-y-2 text-sm">
      {s.events.map((e) => (
        <li key={e.id} className="sm:grid sm:grid-cols-[auto_1fr] sm:gap-x-3">
          <time className="num block text-mute" dateTime={e.at}>{dateTime(e.at)}</time>
          <span>{e.text}</span>
        </li>
      ))}
    </ol>
  );
}
