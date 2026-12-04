import Link from "next/link";
import { notFound } from "next/navigation";
import { ModalityTabs } from "@/components/ModalityTabs";
import { addDays } from "@/core/bets";
import { getModality } from "@/core/modalities";
import { brDay } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { hasHistory, HISTORY_MODALITIES, loadDraws } from "@/server/draws";
import { isAdmin } from "@/server/tracking";
import { DrawAdmin } from "./DrawAdmin";

export const metadata = { title: "Histórico de sorteios" };
export const dynamic = "force-dynamic";

export default async function SorteiosPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requireUser();
  const db = await getDb();
  if (!(await isAdmin(db, user))) notFound();
  const asked = (await searchParams).m ?? "";
  const id = hasHistory(asked) ? asked : "mega-sena";
  const m = getModality(id);
  const draws = await loadDraws(db, id, true);
  const last = draws[draws.length - 1];
  return (
    <div className="space-y-6">
      <header>
        <Link href="/painel" className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Painel da campanha</Link>
        <h1 className="mt-2 text-3xl font-light">Histórico de sorteios</h1>
        <p className="mt-2 text-mute">
          {m.name}: <span className="num text-ivory">{draws.length.toLocaleString("pt-BR")}</span> concursos. O último é o <span className="num text-ivory">{last.contest}</span>, de {brDay(last.date)}.
          A busca roda sozinha uma vez por dia; os jogos registrados para o concurso novo já saem conferidos.
        </p>
      </header>
      <ModalityTabs path="/painel/sorteios" current={id} items={HISTORY_MODALITIES.map((x) => ({ id: x, name: getModality(x).name }))} />
      <DrawAdmin key={`${id}-${last.contest}`} modalityId={id} pool={m.pools[0]} nextContest={last.contest + 1} nextDate={addDays(last.date, 1)} haptics={user.haptics} />
    </div>
  );
}
