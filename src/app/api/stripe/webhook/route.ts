import { NextResponse, type NextRequest } from "next/server";
import { acceptedLinks, billingConfig, handleStripeEvent, verifyStripeSignature } from "@/server/billing";
import { getDb } from "@/server/db";

export const dynamic = "force-dynamic";

/** Avisos da Stripe. Só o corpo exato, com assinatura válida, é aceito. */
export async function POST(req: NextRequest) {
  const cfg = billingConfig();
  if (!cfg) return NextResponse.json({ error: { message: "Pagamentos não configurados.", code: "config" } }, { status: 503 });
  const payload = await req.text();
  if (payload.length > 1_000_000 || !verifyStripeSignature(payload, req.headers.get("stripe-signature"), cfg.webhookSecret)) {
    return NextResponse.json({ error: { message: "Assinatura inválida.", code: "assinatura" } }, { status: 400 });
  }
  let event;
  try { event = JSON.parse(payload); } catch { return NextResponse.json({ error: { message: "Corpo inválido.", code: "corpo" } }, { status: 400 }); }
  // Um erro aqui devolve 500 e a Stripe tenta de novo; o registro do evento impede o tratamento em dobro.
  const outcome = await handleStripeEvent(await getDb(), event, acceptedLinks()!);
  return NextResponse.json({ received: true, outcome });
}
