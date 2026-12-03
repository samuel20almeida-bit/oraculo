import Link from "next/link";
import { parseGameParam } from "@/core/history";
import { getModality, hasModality, listModalities } from "@/core/modalities";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { HISTORY_MODALITIES, historyRange, loadDraws } from "@/server/draws";
import { getSimulation } from "@/server/services";
import { WhatIf } from "./WhatIf";

export const metadata = { title: "E se eu tivesse jogado?" };

export default async function ESePage({ searchParams }: { searchParams: Promise<{ de?: string; n?: string; reais?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const from = sp.de;
  const source = from ? await getSimulation(db, user.id, from) : null;
  const typed = parseGameParam(sp.n, historyRange("mega-sena"));
  const preset = source && hasModality(source.modality_id)
    ? { modalityId: source.modality_id, game: source.combination, code: source.code }
    : null;
  const real = { modalityIds: [...HISTORY_MODALITIES] as string[], contests: (await loadDraws(db)).length, start: sp.reais === "1" };
  return (
    <div className="space-y-6">
      <header>
        <Link href={preset ? `/simulacao/${source!.id}` : typed ? "/estatisticas" : "/"} transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">
          {preset ? `Experimento ${preset.code}` : typed ? "Estatísticas" : "Início"}
        </Link>
        <h1 className="mt-2 text-3xl font-light">E se eu tivesse jogado?</h1>
        <p className="mt-2 text-mute">Escolha seus números. O ORÁCULO simula milhares de sorteios, ou confere contra todos os concursos que já aconteceram.</p>
      </header>
      <WhatIf modalities={listModalities()} real={real} haptics={user.haptics}
        preset={preset ? { ...preset, modalityId: getModality(preset.modalityId).id } : typed ? { modalityId: "mega-sena", game: [typed], code: "" } : null} />
    </div>
  );
}
