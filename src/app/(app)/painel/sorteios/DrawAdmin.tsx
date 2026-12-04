"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NumberPicker } from "@/components/NumberPicker";
import type { Pool } from "@/core/modalities";
import { api } from "@/lib/format";

interface Result { added: number; last: number; checkedBets: number }

const summary = (r: Result) =>
  r.added === 0
    ? `Nenhum concurso novo. O último continua sendo o ${r.last}.`
    : `${r.added} ${r.added === 1 ? "concurso registrado" : "concursos registrados"}, até o ${r.last}. ${r.checkedBets} ${r.checkedBets === 1 ? "jogo conferido" : "jogos conferidos"}.`;

export function DrawAdmin({ modalityId, pool, nextContest, nextDate, haptics }: { modalityId: string; pool: Pool; nextContest: number; nextDate: string; haptics: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"sync" | "add" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(nextDate);
  const [numbers, setNumbers] = useState<number[]>([]);

  async function send(kind: "sync" | "add", body: Record<string, unknown>) {
    setBusy(kind);
    setError(null);
    setMessage(null);
    try {
      setMessage(summary(await api<Result>("/api/history", { method: "POST", body: { action: kind, modalityId, ...body } })));
      setNumbers([]);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel space-y-3">
        <h2 className="text-lg">Buscar concursos novos</h2>
        <p className="text-sm text-mute">Consulta a lista pública de resultados e compara com o que já está guardado antes de gravar.</p>
        <button className="btn btn-primary w-full" disabled={busy !== null} onClick={() => send("sync", {})}>{busy === "sync" ? "Buscando…" : "Buscar agora"}</button>
      </section>

      <form className="panel space-y-4" aria-label="Registrar concurso" onSubmit={(e) => { e.preventDefault(); void send("add", { contest: nextContest, date, numbers }); }}>
        <h2 className="text-lg">Registrar o concurso <span className="num">{nextContest}</span> à mão</h2>
        <div>
          <label className="label" htmlFor="sorteio-data">Data do sorteio</label>
          <input id="sorteio-data" type="date" className="field" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <NumberPicker pool={pool} chosen={numbers} limit={pool.drawn} legend="Dezenas sorteadas" haptics={haptics} onChange={setNumbers} />
        <button className="btn btn-secondary w-full" disabled={busy !== null || numbers.length !== pool.drawn}>{busy === "add" ? "Registrando…" : `Registrar concurso ${nextContest}`}</button>
      </form>

      {message && <p role="status" className="text-verde">{message}</p>}
      {error && <p role="alert" className="text-rubro">{error}</p>}
    </div>
  );
}
