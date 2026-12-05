import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/OracleMark";
import { SALA, VIRADA } from "@/components/extras/copy";
import { todayIn } from "@/core/bets";
import { billingEnabled, extraOnSale, extrasForRef, findPurchase, REF_COOKIE } from "@/server/billing";
import { getDb } from "@/server/db";
import { Confirmado } from "./Confirmado";

export const metadata = { title: "Pagamento" };
export const dynamic = "force-dynamic";

/** Retorno da página de pagamento: acompanha a confirmação e libera o cadastro. */
export default async function ConfirmadoPage({ searchParams }: { searchParams: Promise<{ session_id?: string; oferta?: string }> }) {
  if (!billingEnabled()) redirect("/acesso");
  const sp = await searchParams;
  const sessionId = sp.session_id ?? null;
  const db = await getDb();
  const ref = (await cookies()).get(REF_COOKIE)?.value;
  const p = await findPurchase(db, { sessionId, ref });
  // Entre o pagamento e o cadastro: a Noite do Sorteio e, para quem recusar, o passe só da Virada.
  // Cada oferta aparece uma vez, tem saída visível e nunca segura o cadastro.
  const today = todayIn();
  const bought = p?.status === "pago" && !p.user_id ? await extrasForRef(db, ref) : [];
  const step = p?.status !== "pago" || p.user_id || bought.includes("sala") || bought.includes("virada") || sp.oferta === "feita" || sp.oferta === "nao" ? null
    : sp.oferta === "virada" ? (extraOnSale("virada", today) ? "virada" : null)
    : extraOnSale("sala", today) ? "sala" : null;
  const next = (oferta: string) => `/acesso/confirmado?${new URLSearchParams({ ...(sessionId ? { session_id: sessionId } : {}), oferta })}`;
  return (
    <div className="flex min-h-dvh flex-col bg-obsidian">
      <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center px-6">
        <Link href="/?pagina=1" aria-label="ORÁCULO, voltar à página"><Wordmark width={132} /></Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16 pt-6">
        {step === "sala" ? (
          <div className="page-in" data-oferta="sala">
            <p className="confirm">Pagamento confirmado</p>
            <h1 className="mt-5 text-3xl font-light">Seu grupo vai conferir o jogo cada um no seu canto?</h1>
            <p className="mt-3 text-mute">Na {SALA.name}, todo mundo abre o mesmo link e vê os jogos do bolão acenderem dezena por dezena.</p>
            <ul className="mt-5 space-y-2 text-[0.95rem]">
              {SALA.points.map((x) => (
                <li key={x} className="flex items-start gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" /><span>{x}</span></li>
              ))}
            </ul>
            <p className="mt-5 whitespace-nowrap text-4xl font-light tabular-nums">{SALA.price}</p>
            <p className="mt-1 text-sm text-mute">Pagamento único, em outra página da Stripe. {SALA.note}</p>
            <a href="/api/checkout/extra?item=sala" className="btn btn-primary mt-6 w-full">Incluir a Noite do Sorteio</a>
            <Link href={next(extraOnSale("virada", today) ? "virada" : "nao")} className="btn btn-secondary mt-3 w-full" data-recusar>Não, obrigado. Criar minha conta</Link>
          </div>
        ) : step === "virada" ? (
          <div className="page-in" data-oferta="virada">
            <h1 className="text-3xl font-light">Só uma noite, então: a da Virada.</h1>
            <p className="mt-3 text-mute">{VIRADA.lead} No dia 31 o grupo abre o link do bolão e acompanha junto.</p>
            <p className="mt-5 whitespace-nowrap text-4xl font-light tabular-nums">{VIRADA.price}</p>
            <p className="mt-1 text-sm text-mute">Pagamento único, em outra página da Stripe. {SALA.note}</p>
            <a href="/api/checkout/extra?item=virada" className="btn btn-primary mt-6 w-full">Incluir só a Virada</a>
            <Link href={next("nao")} className="btn btn-secondary mt-3 w-full" data-recusar>Continuar sem. Criar minha conta</Link>
          </div>
        ) : (
          <Confirmado sessionId={sessionId} initial={!p ? "desconhecida" : p.user_id ? "usada" : p.status} email={p?.email ?? ""} extras={bought} />
        )}
      </main>
    </div>
  );
}
