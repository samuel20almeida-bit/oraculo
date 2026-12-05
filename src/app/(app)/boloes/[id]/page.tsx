import Link from "next/link";
import { notFound } from "next/navigation";
import { BetList } from "@/components/bets/BetList";
import { EventLog, SyndicateTotals } from "@/components/bets/SyndicateSheet";
import { todayIn } from "@/core/bets";
import { listModalities } from "@/core/modalities";
import { requireUser } from "@/server/auth";
import { getSyndicate } from "@/server/bets";
import { getDb } from "@/server/db";
import { DeleteSyndicate, RepeatSyndicate, Syndicate } from "./Syndicate";

export const metadata = { title: "Bolão" };

export default async function BolaoPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const today = todayIn();
  const s = await getSyndicate(await getDb(), user.id, (await params).id, today);
  if (!s) notFound();
  return (
    <div className="space-y-6">
      <header>
        <Link href="/boloes" transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Bolões</Link>
        <h1 className="mt-2 break-words text-3xl font-light">{s.name}</h1>
      </header>
      <SyndicateTotals s={s} />
      <Syndicate s={s} modalities={listModalities()} today={today} haptics={user.haptics} />
      <BetList bets={s.bets} modalities={listModalities()} haptics={user.haptics} />
      <details className="panel">
        <summary className="flex min-h-11 cursor-pointer items-center text-lg">Registro de alterações <span className="num ml-2 text-base text-mute">{s.events.length}</span></summary>
        <div className="mt-3"><EventLog s={s} /></div>
      </details>
      {s.members.length > 0 && s.bets.length > 0 && <RepeatSyndicate id={s.id} />}
      <DeleteSyndicate id={s.id} name={s.name} />
    </div>
  );
}
