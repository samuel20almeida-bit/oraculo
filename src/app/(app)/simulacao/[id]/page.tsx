import { notFound } from "next/navigation";
import { getModality, hasModality } from "@/core/modalities";
import { hitsDistribution } from "@/core/simulation";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { getSimulation } from "@/server/services";
import { Experience, type SimulationView } from "./Experience";

export const metadata = { title: "Simulação" };

export default async function SimulacaoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sequencia?: string }> }) {
  const user = await requireUser();
  const [{ id }, { sequencia }] = await Promise.all([params, searchParams]);
  const simulation = await getSimulation(await getDb(), user.id, id);
  if (!simulation || !hasModality(simulation.modality_id)) notFound();
  const modality = getModality(simulation.modality_id);
  return (
    <Experience
      simulation={JSON.parse(JSON.stringify(simulation)) as SimulationView}
      modality={modality}
      hits={hitsDistribution(modality)}
      play={sequencia === "1" && user.play_sequence && !user.reduce_motion}
      sound={user.sound}
      haptics={user.haptics}
    />
  );
}
