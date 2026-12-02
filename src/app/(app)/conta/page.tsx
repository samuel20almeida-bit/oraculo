import Link from "next/link";
import { dateTime, money } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { ACCESS } from "@/server/config";
import { AccountForm } from "./AccountForm";

export const metadata = { title: "Conta" };

const ACCESS_LABEL = { demonstracao: "Demonstração", ativo: "Ativo", expirado: "Expirado" };

export default async function ContaPage() {
  const user = await requireUser();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-light">Conta</h1>
        <p className="mt-2 text-mute">{user.email}, desde {dateTime(user.created_at)}.</p>
      </header>
      <AccountForm name={user.name} defaultEnvironment={user.default_environment} playSequence={user.play_sequence} />
      <Link href="/orcamento" className="panel block hover:border-gold">
        <span className="block text-lg">Controle de orçamento</span>
        <span className="block text-sm text-mute">Limite mensal e gasto estimado</span>
      </Link>
      <section className="panel">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg">Acesso ORÁCULO</h2>
          <span className="text-mute">{ACCESS_LABEL[user.access_status]}</span>
        </div>
        <p className="mt-2"><span className="num text-3xl font-light">{money(ACCESS.priceCents)}</span> <span className="text-mute">valor conceitual</span></p>
        <p className="mt-2 text-sm text-mute">
          {ACCESS.billingEnabled
            ? "Pagamento habilitado."
            : "Nenhuma cobrança é feita. O pagamento só será ligado depois de definidos os termos comerciais, a duração do acesso e a autorização para integrar um meio de pagamento. Até lá, todos os recursos ficam liberados em demonstração."}
        </p>
        <button className="btn btn-secondary mt-4" disabled>Assinar indisponível</button>
      </section>
    </div>
  );
}
