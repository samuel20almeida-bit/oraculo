import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { findPurchase, REF_COOKIE } from "@/server/billing";
import { getDb } from "@/server/db";

export const dynamic = "force-dynamic";

/** Situação da compra desta tela, para a página de retorno acompanhar a confirmação. */
export async function GET(req: NextRequest) {
  const p = await findPurchase(await getDb(), { sessionId: req.nextUrl.searchParams.get("session_id"), ref: (await cookies()).get(REF_COOKIE)?.value });
  const status = !p ? "desconhecida" : p.user_id ? "usada" : p.status;
  // O e-mail do pagamento só serve para preencher o cadastro de quem acabou de pagar.
  return NextResponse.json({ status, email: status === "pago" ? p?.email ?? "" : "" });
}
