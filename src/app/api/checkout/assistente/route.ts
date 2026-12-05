import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/server/auth";
import { assistantCheckoutUrl } from "@/server/billing";

export const dynamic = "force-dynamic";

/** Leva quem já tem conta à página de pagamento do Assistente, com a conta na referência da compra. */
export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/entrar", req.nextUrl.origin), 303);
  const url = user.assistant ? null : assistantCheckoutUrl(user.id);
  return NextResponse.redirect(url ?? new URL("/assistente", req.nextUrl.origin), 303);
}
