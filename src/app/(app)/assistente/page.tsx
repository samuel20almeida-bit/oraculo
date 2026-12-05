import Link from "next/link";
import { getModality, hasModality } from "@/core/modalities";
import { assistantAllowed, assistantConfigured, DAILY_LIMIT, usageToday } from "@/server/assistant";
import { assistantOnSale } from "@/server/billing";
import { Offer } from "./Offer";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { getSimulation } from "@/server/services";
import { Chat } from "./Chat";

export const metadata = { title: "Assistente" };

export default async function AssistentePage({ searchParams }: { searchParams: Promise<{ sobre?: string; comprado?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const about = sp.sobre;
  const db = await getDb();
  const simulation = about ? await getSimulation(db, user.id, about) : null;
  const subject = simulation && hasModality(simulation.modality_id)
    ? { id: simulation.id, code: simulation.code, modality: getModality(simulation.modality_id).name }
    : null;
  const remaining = Math.max(0, DAILY_LIMIT - await usageToday(db, user.id));
  return (
    <div className="flex min-h-[calc(100dvh-13rem)] flex-col lg:min-h-[calc(100dvh-6rem)]">
      <header>
        <Link href={subject ? `/simulacao/${subject.id}` : "/"} transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">
          {subject ? `Experimento ${subject.code}` : "Início"}
        </Link>
        <h1 className="mt-2 text-3xl font-light">Assistente</h1>
        <p className="mt-2 text-mute">
          {subject ? `Pergunte sobre a combinação de ${subject.modality} ou sobre qualquer número do ORÁCULO.` : "Pergunte sobre qualquer número que você viu no ORÁCULO."}
        </p>
      </header>
      {!(await assistantAllowed(db, user))
        ? <Offer onSale={assistantOnSale()} limit={DAILY_LIMIT} returning={sp.comprado === "1"} />
        : <Chat available={assistantConfigured()} subject={subject} remaining={remaining} firstName={user.name.split(" ")[0]} />}
    </div>
  );
}
