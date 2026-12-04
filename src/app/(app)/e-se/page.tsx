import Link from "next/link";
import { parseGameParam } from "@/core/history";
import { getModality, hasModality, listModalities } from "@/core/modalities";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { hasHistory, HISTORY_MODALITIES, historyRange, loadDraws } from "@/server/draws";
import { getSimulation } from "@/server/services";
import { WhatIf } from "./WhatIf";

export const metadata = { title: "E se eu tivesse jogado?" };

export default async function ESePage({ searchParams }: { searchParams: Promise<{ de?: string; n?: string; m?: string; reais?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const from = sp.de;
  const source = from ? await getSimulation(db, user.id, from) : null;
  const typedId = hasHistory(sp.m ?? "") ? (sp.m as string) : "mega-sena";
  const typed = hasHistory(typedId) ? parseGameParam(sp.n, historyRange(typedId)) : null;
  const preset = source && hasModality(source.modality_id)
    ? { modalityId: source.modality_id, game: source.combination, code: source.code }
    : null;
  const contests: Record<string, number> = {};
  for (const id of HISTORY_MODALITIES) contests[id] = (await loadDraws(db, id)).length;
  const real = { contests, start: sp.reais === "1" };
  return (
    <div className="space-y-6">
      <header>
        <Link href={preset ? `/simulacao/${source!.id}` : typed ? `/estatisticas?m=${typedId}` : "/"} transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">
          {preset ? `Experimento ${preset.code}` : typed ? "Estatísticas" : "Início"}
        </Link>
        <h1 className="mt-2 text-3xl font-light">E se eu tivesse jogado?</h1>
        <p className="mt-2 text-mute">Escolha seus números. O ORÁCULO simula milhares de sorteios, ou confere contra todos os concursos que já aconteceram.</p>
      </header>
      <WhatIf modalities={listModalities()} real={real} haptics={user.haptics}
        preset={preset ? { ...preset, modalityId: getModality(preset.modalityId).id } : typed ? { modalityId: typedId, game: [typed], code: "" } : null} />
    </div>
  );
}
