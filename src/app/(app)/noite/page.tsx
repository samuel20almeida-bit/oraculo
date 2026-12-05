import Link from "next/link";
import { SALA, VIRADA } from "@/components/extras/copy";
import { Returning } from "@/components/extras/Returning";
import { todayIn } from "@/core/bets";
import { requireUser } from "@/server/auth";
import { listSyndicates } from "@/server/bets";
import { extraOnSale, VIRADA_DATE } from "@/server/billing";
import { getDb } from "@/server/db";
import { salaAllowed } from "@/server/noite";

export const metadata = { title: "Noite do Sorteio" };

export default async function NoiteAppPage({ searchParams }: { searchParams: Promise<{ comprado?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const today = todayIn();
  const all = await salaAllowed(db, user, null);
  const virada = !all && await salaAllowed(db, user, { modalityId: "mega-sena", drawDate: VIRADA_DATE });
  const saleAll = extraOnSale("sala", today), saleVirada = extraOnSale("virada", today);
  const syndicates = all || virada ? await listSyndicates(db, user.id) : [];
  return (
    <div className="space-y-6">
      <header>
        <Link href="/boloes" transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Bolões</Link>
        <h1 className="mt-2 text-3xl font-light">{SALA.name}</h1>
        <p className="mt-2 text-mute">{SALA.lead}</p>
      </header>
      {all || virada ? (
        <section className="panel space-y-3" data-noite-ativa>
          <p className="confirm">{all ? "Ligada em todos os seus bolões" : "Ligada para a Mega da Virada, em 31/12"}</p>
          <p className="text-mute">Abra um bolão, crie o link de consulta e mande a sala no grupo. {SALA.note}</p>
          {syndicates.length > 0 ? (
            <ul className="border-t border-line">
              {syndicates.map((s) => (
                <li key={s.id} className="border-b border-line last:border-b-0"><Link href={`/boloes/${s.id}#noite`} className="flex min-h-11 items-center justify-between gap-3 py-2 hover:text-gold"><span className="truncate">{s.name}</span><span aria-hidden="true" className="text-mute">›</span></Link></li>
              ))}
            </ul>
          ) : <Link href="/boloes" className="btn btn-secondary w-full">Montar um bolão</Link>}
          {virada && saleAll && <p className="text-sm text-mute">Quer a sala em todos os sorteios? <a href="/api/checkout/extra?item=sala" className="underline underline-offset-4 hover:text-ivory">Incluir a Noite do Sorteio, {SALA.price}</a></p>}
        </section>
      ) : sp.comprado === "1" ? <Returning /> : (
        <div className="panel space-y-4" data-oferta-noite>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-lg">{SALA.name}</p>
            {saleAll && <p className="num whitespace-nowrap text-2xl font-light text-gold">{SALA.price}</p>}
          </div>
          <ul className="space-y-2 text-[0.95rem]">
            {SALA.points.map((x) => (
              <li key={x} className="flex items-start gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" /><span>{x}</span></li>
            ))}
          </ul>
          <p className="text-sm text-mute">{SALA.note}</p>
          {saleAll ? (
            <>
              <a href="/api/checkout/extra?item=sala" className="btn btn-primary w-full">Incluir a Noite do Sorteio</a>
              {saleVirada && <a href="/api/checkout/extra?item=virada" className="btn btn-secondary w-full" data-oferta-virada>{VIRADA.name}, {VIRADA.price}</a>}
              <p className="text-sm text-mute">Pagamento único, na página da Stripe. Você pode desistir em até 7 dias e receber o valor de volta.</p>
            </>
          ) : <p className="text-mute">A Noite do Sorteio não faz parte desta conta e ainda não está à venda.</p>}
        </div>
      )}
    </div>
  );
}
