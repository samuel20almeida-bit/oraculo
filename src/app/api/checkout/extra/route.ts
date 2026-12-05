import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { todayIn } from "@/core/bets";
import { currentUser } from "@/server/auth";
import { EXTRA_KINDS, extraCheckoutUrl, extraOnSale, isRef, REF_COOKIE, userReference, type ExtraKind } from "@/server/billing";

export const dynamic = "force-dynamic";

/**
 * Leva à página de pagamento de um extra. Quem já tem conta compra para ela;
 * quem acabou de pagar o acesso (e ainda não se cadastrou) compra pela referência daquela compra.
 */
export async function GET(req: NextRequest) {
  const item = req.nextUrl.searchParams.get("item") as ExtraKind;
  const back = (path: string) => NextResponse.redirect(new URL(path, req.nextUrl.origin), 303);
  if (!EXTRA_KINDS.includes(item) || !extraOnSale(item, todayIn())) return back("/");
  const user = await currentUser();
  const ref = (await cookies()).get(REF_COOKIE)?.value;
  const reference = user ? userReference(user.id) : isRef(ref) ? ref : null;
  const url = reference && extraCheckoutUrl(item, reference);
  return url ? NextResponse.redirect(url, 303) : back("/acesso");
}
