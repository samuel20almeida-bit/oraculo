import { notFound } from "next/navigation";
import { getModality } from "@/core/modalities";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { getPrediction, hasPassed } from "@/server/services";
import { Revelacao, type PredictionView } from "./Revelacao";

export const metadata = { title: "Revelação" };

export default async function RevelacaoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sequencia?: string }> }) {
  const user = await requireUser();
  const [{ id }, { sequencia }] = await Promise.all([params, searchParams]);
  const prediction = await getPrediction(await getDb(), user.id, id);
  if (!prediction) notFound();
  const view = JSON.parse(JSON.stringify(prediction)) as PredictionView;
  return (
    <Revelacao
      prediction={view}
      modality={getModality(prediction.modality_id)}
      play={sequencia === "1" && user.play_sequence}
      drawPassed={hasPassed(prediction.draw_at)}
    />
  );
}
