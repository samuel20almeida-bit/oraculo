"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, money } from "@/lib/format";
import type { BudgetStatus } from "@/server/services";

export function BudgetForm({ initial }: { initial: BudgetStatus }) {
  const router = useRouter();
  const [budget, setBudget] = useState(initial);
  const [limit, setLimit] = useState(initial.limitCents === null ? "" : String(initial.limitCents / 100));
  const [block, setBlock] = useState(initial.block);
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setError(null);
    try {
      const value = limit.trim() === "" ? null : Math.round(Number(limit.replace(",", ".")) * 100);
      if (value !== null && (!Number.isFinite(value) || value < 0)) throw new Error("Informe um valor em reais, por exemplo 50.");
      const res = await api<{ budget: BudgetStatus }>("/api/budget", { method: "PUT", body: { limitCents: value, block } });
      setBudget(res.budget);
      setState("saved");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }

  const pct = budget.limitCents ? Math.min(100, (budget.spentCents / budget.limitCents) * 100) : 0;
  const over = budget.limitCents !== null && budget.spentCents > budget.limitCents;
  return (
    <>
      <section className="panel">
        <h2 className="text-lg">Este mês</h2>
        <p className="mt-2"><span className="num text-4xl font-light">{money(budget.spentCents)}</span>
          {budget.limitCents !== null && <span className="text-mute"> de {money(budget.limitCents)}</span>}</p>
        {budget.limitCents !== null && budget.limitCents > 0 && (
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-line" role="meter" aria-valuemin={0} aria-valuemax={budget.limitCents} aria-valuenow={budget.spentCents} aria-label="Orçamento usado">
            <div className={`h-full rounded-full ${over ? "bg-rubro" : "bg-gold"}`} style={{ width: `${pct}%` }} />
          </div>
        )}
        <p className="mt-3 text-sm text-mute">
          Custo estimado de {budget.games} jogo(s) simulado(s) no mundo real, pelo preço da aposta simples.
          O ORÁCULO não faz apostas; o valor só vira gasto se você apostar. O universo Laplace não custa nada.
        </p>
      </section>

      <form onSubmit={save} className="panel space-y-4">
        <div>
          <label className="label" htmlFor="limite">Limite mensal em reais</label>
          <input id="limite" className="field num" inputMode="decimal" placeholder="Sem limite" value={limit}
            onChange={(e) => { setLimit(e.target.value); setState("idle"); }} />
        </div>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" className="mt-1 h-5 w-5 accent-[#00c981]" checked={block} onChange={(e) => { setBlock(e.target.checked); setState("idle"); }} />
          <span>Bloquear consultas que ultrapassem o limite
            <span className="block text-sm text-mute">Desligado, o ORÁCULO apenas avisa.</span></span>
        </label>
        {error && <p role="alert" className="text-rubro">{error}</p>}
        <button className="btn btn-primary" disabled={state === "busy"}>{state === "saved" ? "Orçamento salvo" : "Salvar orçamento"}</button>
      </form>

      <p className="text-sm text-mute">
        Se apostar deixou de ser diversão, procure ajuda: CVV 188 (24 h, gratuito) ou Jogadores Anônimos, jogadoresanonimos.com.br.
      </p>
    </>
  );
}
