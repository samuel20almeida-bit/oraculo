import Link from "next/link";
import { notFound } from "next/navigation";
import { BetList } from "@/components/bets/BetList";
import { EventLog, SyndicateTotals } from "@/components/bets/SyndicateSheet";
import { todayIn } from "@/core/bets";
import { listModalities } from "@/core/modalities";
import { requireUser } from "@/server/auth";
import { getSyndicate } from "@/server/bets";
import { getDb } from "@/server/db";
import { roomTargets, salaAllowed } from "@/server/noite";
import { pickTarget } from "@/core/noite";
import { brDay } from "@/lib/format";
import { DeleteSyndicate, NightLinks, RepeatSyndicate, Syndicate } from "./Syndicate";

export const metadata = { title: "Bolão" };

export default async function BolaoPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const today = todayIn();
  const db = await getDb();
  const s = await getSyndicate(db, user.id, (await params).id, today);
  if (!s) notFound();
  const night = pickTarget(roomTargets(s), today);
  const nightOn = night ? await salaAllowed(db, user, night) : false;
  return (
    <div className="space-y-6">
      <header>
        <Link href="/boloes" transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Bolões</Link>
        <h1 className="mt-2 break-words text-3xl font-light">{s.name}</h1>
      </header>
      <SyndicateTotals s={s} />
      <Syndicate s={s} modalities={listModalities()} today={today} haptics={user.haptics} />
      <BetList bets={s.bets} modalities={listModalities()} haptics={user.haptics} />
      {night && (
        <section id="noite" aria-labelledby="noite-titulo" className="panel space-y-3" data-noite-card>
          <h2 id="noite-titulo" className="text-lg">Noite do Sorteio</h2>
          {!nightOn ? (
            <>
              <p className="text-sm text-mute">O grupo abre o mesmo link e vê os jogos do bolão acenderem dezena por dezena no sorteio de <span className="num">{brDay(night.drawDate)}</span>.</p>
              <Link href="/noite" className="btn btn-secondary w-full">Conhecer a Noite do Sorteio</Link>
            </>
          ) : !s.shareToken ? (
            <p className="text-sm text-mute">Crie o link de consulta acima: a sala do sorteio de <span className="num">{brDay(night.drawDate)}</span> usa o mesmo endereço.</p>
          ) : (
            <>
              <p className="text-sm text-mute">A sala do sorteio de <span className="num">{brDay(night.drawDate)}</span> está pronta. As dezenas entram depois que o resultado é publicado.</p>
              <NightLinks token={s.shareToken} name={s.name} drawDate={brDay(night.drawDate)} />
            </>
          )}
        </section>
      )}
      <details className="panel">
        <summary className="flex min-h-11 cursor-pointer items-center text-lg">Registro de alterações <span className="num ml-2 text-base text-mute">{s.events.length}</span></summary>
        <div className="mt-3"><EventLog s={s} /></div>
      </details>
      {s.members.length > 0 && s.bets.length > 0 && <RepeatSyndicate id={s.id} />}
      <DeleteSyndicate id={s.id} name={s.name} />
    </div>
  );
}
