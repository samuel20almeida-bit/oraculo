import Link from "next/link";
import { getModality, hasModality, listModalities } from "@/core/modalities";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { getSimulation } from "@/server/services";
import { WhatIf } from "./WhatIf";

export const metadata = { title: "E se eu tivesse jogado?" };

export default async function ESePage({ searchParams }: { searchParams: Promise<{ de?: string }> }) {
  const user = await requireUser();
  const from = (await searchParams).de;
  const source = from ? await getSimulation(await getDb(), user.id, from) : null;
  const preset = source && hasModality(source.modality_id)
    ? { modalityId: source.modality_id, game: source.combination, code: source.code }
    : null;
  return (
    <div className="space-y-6">
      <header>
        <Link href={preset ? `/simulacao/${source!.id}` : "/"} transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">
          {preset ? `Experimento ${preset.code}` : "Início"}
        </Link>
        <h1 className="mt-2 text-3xl font-light">E se eu tivesse jogado?</h1>
        <p className="mt-2 text-mute">Escolha seus números. O ORÁCULO simula milhares de sorteios e mostra quantas vezes eles teriam saído.</p>
      </header>
      <WhatIf modalities={listModalities()} preset={preset && { ...preset, modalityId: getModality(preset.modalityId).id }} haptics={user.haptics} />
    </div>
  );
}
