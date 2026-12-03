import Link from "next/link";
import { formatBig } from "@/core/math/combinatorics";
import { formatGame, getModality, hasModality } from "@/core/modalities";
import { dateTime } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { listSimulations } from "@/server/services";

export const metadata = { title: "Histórico" };

export default async function HistoricoPage({ searchParams }: { searchParams: Promise<{ salvos?: string }> }) {
  const user = await requireUser();
  const savedOnly = (await searchParams).salvos === "1";
  const records = (await listSimulations(await getDb(), user.id, { savedOnly })).filter((s) => hasModality(s.modality_id));
  const tab = (on: boolean) => `flex min-h-11 flex-1 items-center justify-center rounded-xl border transition-colors ${on ? "border-gold text-ivory" : "border-line text-mute"}`;
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-light">Histórico</h1>
        <p className="mt-2 text-mute">Cada simulação fica registrada com data, identificador e probabilidade.</p>
      </header>

      <nav aria-label="Filtro" className="flex gap-2">
        <Link href="/historico" aria-current={!savedOnly ? "page" : undefined} className={tab(!savedOnly)}>Todas</Link>
        <Link href="/historico?salvos=1" aria-current={savedOnly ? "page" : undefined} className={tab(savedOnly)}>Salvas</Link>
        <Link href="/comparar" className={tab(false)}>Comparar</Link>
      </nav>

      {records.length === 0 ? (
        <div className="panel">
          <p className="text-mute">{savedOnly ? "Nenhuma combinação salva. Abra uma simulação e toque em Salvar combinação." : "Nenhuma simulação ainda."}</p>
          {!savedOnly && <Link href="/" className="btn btn-primary mt-4">Iniciar simulação</Link>}
        </div>
      ) : (
        <ul className="space-y-3">
          {records.map((s) => {
            const m = getModality(s.modality_id);
            return (
              <li key={s.id}>
                <Link href={`/simulacao/${s.id}`} className="panel block transition-colors hover:border-gold">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-lg">{m.name}</span>
                    {s.saved && <span className="flex items-center gap-2 text-sm text-mute"><span className="h-2 w-2 rounded-full bg-verde" aria-hidden="true" />Salva</span>}
                  </div>
                  <p className="num mt-2 break-words text-gold">{formatGame(m, s.combination).replaceAll(" - ", " · ")}</p>
                  <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm">
                    <dt className="text-mute">Experimento</dt><dd className="num">{s.code}</dd>
                    <dt className="text-mute">Data</dt><dd className="num">{dateTime(s.created_at)}</dd>
                    <dt className="text-mute">Probabilidade</dt><dd className="num">1 em {formatBig(s.one_in)}</dd>
                  </dl>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
