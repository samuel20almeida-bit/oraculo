"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, parseMoney } from "@/lib/format";

export function NewSyndicate() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [quota, setQuota] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { id } = await api<{ id: string }>("/api/syndicates", { method: "POST", body: { action: "create", name, quotaCents: parseMoney(quota) } });
      router.push(`/boloes/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={create} className="panel space-y-4" aria-label="Novo bolão">
      <h2 className="text-lg">Novo bolão</h2>
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <div>
          <label className="label" htmlFor="bolao-nome">Nome</label>
          <input id="bolao-nome" className="field" required maxLength={80} placeholder="Bolão da firma" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="bolao-cota">Valor da cota (R$)</label>
          <input id="bolao-cota" className="field num" inputMode="decimal" placeholder="10,00" value={quota} onChange={(e) => setQuota(e.target.value)} />
        </div>
      </div>
      {error && <p role="alert" className="text-rubro">{error}</p>}
      <button className="btn btn-primary" disabled={busy || !name.trim()}>{busy ? "Criando…" : "Criar bolão"}</button>
    </form>
  );
}
