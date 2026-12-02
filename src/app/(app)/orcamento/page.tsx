import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { budgetStatus } from "@/server/services";
import { BudgetForm } from "./BudgetForm";

export const metadata = { title: "Orçamento" };

export default async function OrcamentoPage() {
  const user = await requireUser();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-light">Controle de orçamento</h1>
        <p className="mt-2 text-mute">
          Loteria tem retorno esperado negativo: em média, quem aposta perde. Defina quanto aceita gastar por mês
          e o ORÁCULO não gera simulações além disso.
        </p>
      </header>
      <BudgetForm initial={await budgetStatus(await getDb(), user)} />
    </div>
  );
}
