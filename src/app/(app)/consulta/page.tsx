import { listModalities } from "@/core/modalities";
import { requireUser } from "@/server/auth";
import { PRECISIONS } from "@/server/config";
import { getDb } from "@/server/db";
import { budgetStatus } from "@/server/services";
import { ConsultaFlow } from "./ConsultaFlow";

export const metadata = { title: "Consultar" };

export default async function ConsultaPage() {
  const user = await requireUser();
  const budget = await budgetStatus(await getDb(), user);
  return (
    <ConsultaFlow
      modalities={listModalities()}
      defaultEnvironment={user.default_environment}
      playSequence={user.play_sequence}
      budget={budget}
      precisions={[...PRECISIONS]}
    />
  );
}
