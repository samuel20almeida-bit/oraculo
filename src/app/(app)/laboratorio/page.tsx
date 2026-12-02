import Link from "next/link";
import { listModalities } from "@/core/modalities";
import { requireUser } from "@/server/auth";
import { Lab } from "./Lab";

export const metadata = { title: "Laboratório" };

export default async function LaboratorioPage() {
  await requireUser();
  return (
    <div className="space-y-8">
      <header>
        <Link href="/conta" className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Minha conta</Link>
        <h1 className="mt-2 text-3xl font-light">Laboratório de probabilidades</h1>
        <p className="mt-2 text-mute">
          Experimentos reproduzíveis para quem quer ver a matemática funcionando. A mesma semente produz sempre o mesmo resultado.
        </p>
      </header>
      <Lab modalities={listModalities().map((m) => ({ id: m.id, name: m.name }))} />
    </div>
  );
}
