import Link from "next/link";
import { historyStats } from "@/core/history";
import { getModality } from "@/core/modalities";
import { modalityMath } from "@/core/simulation";
import { formatBig } from "@/core/math/combinatorics";
import { brDay } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { historyRange, loadDraws } from "@/server/draws";
import { Stats } from "./Stats";

export const metadata = { title: "Estatísticas" };
export const dynamic = "force-dynamic";

export default async function EstatisticasPage() {
  const user = await requireUser();
  const draws = await loadDraws(await getDb());
  const m = getModality("mega-sena");
  const range = historyRange("mega-sena");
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
      <Stats modality={m} windows={windows} oneIn={formatBig(modalityMath(m).oneIn)} haptics={user.haptics} />
    </div>
  );
}
