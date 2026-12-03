import Link from "next/link";
import { getModality, hasModality } from "@/core/modalities";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { listSimulations } from "@/server/services";
import { Comparer, type RecordOption } from "./Comparer";

export const metadata = { title: "Comparar" };

export default async function CompararPage({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const records: RecordOption[] = (await listSimulations(await getDb(), user.id))
    .filter((s) => hasModality(s.modality_id))
    .map((s) => ({ id: s.id, code: s.code, modalityId: s.modality_id, createdAt: s.created_at.toISOString(), combination: s.combination, saved: s.saved }));
  const modalities = [...new Set(records.map((r) => r.modalityId))].map(getModality);
  return (
    <div className="space-y-6">
      <header>
        <Link href="/historico" className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Histórico</Link>
        <h1 className="mt-2 text-3xl font-light">Comparar</h1>
        <p className="mt-2 text-mute">Duas combinações lado a lado: o que têm em comum e qual era a chance disso.</p>
      </header>
      {records.length === 0 ? (
        <div className="panel">
          <p className="text-mute">Você ainda não tem simulações para comparar.</p>
          <Link href="/" className="btn btn-primary mt-4">Iniciar simulação</Link>
        </div>
      ) : (
        <Comparer records={records} modalities={modalities} initialA={sp.a} initialB={sp.b} />
      )}
    </div>
  );
}
