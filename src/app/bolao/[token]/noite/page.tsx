import Link from "next/link";
import { notFound } from "next/navigation";
import { Wordmark } from "@/components/OracleMark";
import { brDay } from "@/lib/format";
import { getDb } from "@/server/db";
import { getRoom } from "@/server/noite";
import { Room } from "./Room";

export const dynamic = "force-dynamic";
export const metadata = { title: "Noite do Sorteio", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

/** Sala do bolão: o grupo abre o mesmo link e acompanha as dezenas entrarem nos jogos. */
export default async function NoitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ s?: string; ensaio?: string; ritmo?: string }> }) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  const room = await getRoom(await getDb(), token, { wanted: sp.s, rehearsal: sp.ensaio === "1" });
  if (!room) notFound();
  const t = room.target;
  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-6 py-10">
      <Link href="/" aria-label="ORÁCULO"><Wordmark width={156} /></Link>
      <header>
        <p className="text-sm text-mute">Noite do Sorteio</p>
        <h1 className="mt-1 break-words text-3xl font-light">{room.name}</h1>
        {t && <p className="mt-2 text-mute">{t.modality} · sorteio de <span className="num">{brDay(t.drawDate)}</span>{room.contest && !room.rehearsal ? <> · concurso <span className="num">{room.contest}</span></> : null}</p>}
      </header>
      {!room.allowed ? (
        <div className="panel" data-noite-fechada>
          <p className="text-lg">A sala deste bolão não está aberta.</p>
          <p className="mt-1 text-mute">Quem organiza o bolão abre a Noite do Sorteio pelo aplicativo.</p>
        </div>
      ) : !t ? (
        <div className="panel">
          <p className="text-lg">Ainda não há jogos para acompanhar.</p>
          <p className="mt-1 text-mute">A sala acompanha jogos de Mega-Sena, Lotofácil e Quina registrados no bolão.</p>
        </div>
      ) : (
        <Room key={`${t.key}-${room.rehearsal ? "ensaio" : "real"}`} token={room.token} name={room.name} target={t} order={room.order} rehearsal={room.rehearsal}
          drawDay={room.today >= t.drawDate} stepMs={sp.ritmo === "1" ? 250 : 3500} />
      )}
      {room.others.length > 0 && (
        <nav aria-label="Outros sorteios do bolão" className="text-sm text-mute">
          <p>Outros sorteios deste bolão</p>
          <ul className="mt-1 flex flex-wrap gap-x-5">
            {room.others.map((o) => (
              <li key={o.key}><Link href={`/bolao/${room.token}/noite?s=${o.key}`} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ivory">{o.modality}, {brDay(o.drawDate)}</Link></li>
            ))}
          </ul>
        </nav>
      )}
      <Link href={`/bolao/${room.token}`} className="inline-flex min-h-11 items-center text-sm text-mute underline underline-offset-4 hover:text-ivory">Ver participantes, pagamentos e divisão</Link>
    </main>
  );
}
