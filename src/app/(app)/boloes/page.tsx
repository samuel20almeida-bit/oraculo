import Link from "next/link";
import { Welcome } from "@/components/Welcome";
import { money } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { listSyndicates } from "@/server/bets";
import { getDb } from "@/server/db";
import { NewSyndicate } from "./NewSyndicate";

export const metadata = { title: "Bolões" };

export default async function BoloesPage({ searchParams }: { searchParams: Promise<{ inicio?: string }> }) {
  const user = await requireUser();
  const first = (await searchParams).inicio === "1";
  const list = await listSyndicates(await getDb(), user.id);
  return (
    <div className="space-y-6">
      {first && <Welcome firstName={user.name.split(" ")[0]} />}
      <header>
        <Link href="/jogos" transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Meus jogos</Link>
        <h1 className="mt-2 text-3xl font-light">Bolões</h1>
        <p className="mt-2 text-mute">{first && list.length === 0 && "Comece dando um nome ao bolão do seu grupo. "}Registre quem participa, quantas cotas cada um tem e quem já pagou. Todos consultam o mesmo registro por um link.</p>
      </header>
      {list.length > 0 && (
        <ul className="space-y-3">
          {list.map((s) => (
            <li key={s.id}>
              <Link href={`/boloes/${s.id}`} transitionTypes={["nav-forward"]} className="panel block transition-colors hover:border-gold">
                <span className="block text-lg">{s.name}</span>
                <span className="block text-sm text-mute">
                  {s.members} {s.members === 1 ? "participante" : "participantes"} · <span className="num">{s.paidQuotas}</span> de <span className="num">{s.quotas}</span> cotas pagas
                  {s.quotaCents !== null && <> · cota de {money(s.quotaCents)}</>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <NewSyndicate />
    </div>
  );
}
