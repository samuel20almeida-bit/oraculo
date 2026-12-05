import Link from "next/link";
import { notFound } from "next/navigation";
import { BetList } from "@/components/bets/BetList";
import { EventLog, MemberTable, SyndicateTotals } from "@/components/bets/SyndicateSheet";
import { Wordmark } from "@/components/OracleMark";
import { listModalities } from "@/core/modalities";
import { getSharedSyndicate } from "@/server/bets";
import { getDb } from "@/server/db";
import { roomOpen } from "@/server/noite";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bolão", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

/** Consulta do bolão pelo link compartilhado: só leitura, sem conta. */
export default async function BolaoCompartilhado({ params }: { params: Promise<{ token: string }> }) {
  const db = await getDb();
  const s = await getSharedSyndicate(db, (await params).token);
  if (!s) notFound();
  const night = await roomOpen(db, s);
  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-6 py-10">
      <Link href="/" aria-label="ORÁCULO"><Wordmark width={156} /></Link>
      <header>
        <p className="text-sm text-mute">Bolão</p>
        <h1 className="mt-1 break-words text-3xl font-light">{s.name}</h1>
      </header>
      {night && <Link href={`/bolao/${s.shareToken}/noite`} className="btn btn-secondary w-full" data-noite-link>Noite do Sorteio: acompanhar os jogos do grupo</Link>}
      <SyndicateTotals s={s} />
      <section aria-labelledby="participantes" className="panel">
        <h2 id="participantes" className="mb-2 text-lg">Participantes</h2>
        {s.members.length ? <MemberTable s={s} /> : <p className="text-mute">Nenhum participante registrado.</p>}
      </section>
      <BetList bets={s.bets} modalities={listModalities()} readOnly />
      <section aria-labelledby="registro" className="panel">
        <h2 id="registro" className="mb-3 text-lg">Registro de alterações</h2>
        <EventLog s={s} />
      </section>
    </main>
  );
}
