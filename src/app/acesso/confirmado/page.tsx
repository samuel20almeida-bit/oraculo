import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/OracleMark";
import { billingEnabled, findPurchase, REF_COOKIE } from "@/server/billing";
import { getDb } from "@/server/db";
import { Confirmado } from "./Confirmado";

export const metadata = { title: "Pagamento" };
export const dynamic = "force-dynamic";

/** Retorno da página de pagamento: acompanha a confirmação e libera o cadastro. */
export default async function ConfirmadoPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  if (!billingEnabled()) redirect("/acesso");
  const sessionId = (await searchParams).session_id ?? null;
  const p = await findPurchase(await getDb(), { sessionId, ref: (await cookies()).get(REF_COOKIE)?.value });
  return (
    <div className="flex min-h-dvh flex-col bg-obsidian">
      <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center px-6">
        <Link href="/?pagina=1" aria-label="ORÁCULO, voltar à página"><Wordmark width={132} /></Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16 pt-6">
        <Confirmado sessionId={sessionId} initial={!p ? "desconhecida" : p.user_id ? "usada" : p.status} email={p?.email ?? ""} />
      </main>
    </div>
  );
}
