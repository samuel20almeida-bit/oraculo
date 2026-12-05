import { NextResponse, type NextRequest } from "next/server";
import { checkoutUrl, newRef, REF_COOKIE } from "@/server/billing";

export const dynamic = "force-dynamic";

/** Leva à página de pagamento da Stripe, guardando neste navegador a referência da compra. */
export async function GET(req: NextRequest) {
  const ref = newRef();
  const url = checkoutUrl(ref);
  if (!url) return NextResponse.redirect(new URL("/acesso", req.nextUrl.origin), 303);
  const res = NextResponse.redirect(url, 303);
  res.cookies.set(REF_COOKIE, ref, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 86_400,
    secure: process.env.NODE_ENV === "production" && process.env.ORACULO_INSECURE_COOKIES !== "1",
  });
  return res;
}
