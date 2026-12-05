import Link from "next/link";
import { ModalityTabs } from "@/components/ModalityTabs";
import { historyStats } from "@/core/history";
import { formatBig } from "@/core/math/combinatorics";
import { getModality } from "@/core/modalities";
import { modalityMath } from "@/core/simulation";
import { brDay } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { hasHistory, HISTORY_MODALITIES, historyRange, loadDraws } from "@/server/draws";
import { markTour } from "@/server/tour";
import { Stats } from "./Stats";

export const metadata = { title: "Estatísticas" };
export const dynamic = "force-dynamic";

export default async function EstatisticasPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requireUser();
  const asked = (await searchParams).m ?? "";
  const id = hasHistory(asked) ? asked : "mega-sena";
  const db = await getDb();
  await markTour(db, user, "estatisticas");
  const draws = await loadDraws(db, id);
  const m = getModality(id);
  const range = historyRange(id);
  const windows = [0, 500, 100].map((w) => ({ window: w, stats: historyStats(draws, range, w || undefined) }));
  const all = windows[0].stats;
  return (
    <div className="space-y-6">
      <header>
        <Link href="/" transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Início</Link>
        <h1 className="mt-2 text-3xl font-light">Estatísticas da {m.name}</h1>
        <p className="mt-2 text-mute">
          Todos os <span className="num text-ivory">{all.draws.toLocaleString("pt-BR")}</span> concursos, de {brDay(all.first.date)} a {brDay(all.last.date)}.
        </p>
      </header>
      <ModalityTabs path="/estatisticas" current={id} items={HISTORY_MODALITIES.map((x) => ({ id: x, name: getModality(x).name }))} />
      <Stats key={id} modality={m} windows={windows} oneIn={formatBig(modalityMath(m).oneIn)} haptics={user.haptics} />
    </div>
  );
}
