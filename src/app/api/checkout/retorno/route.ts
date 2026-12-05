import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/server/auth";

export const dynamic = "force-dynamic";

/** Volta do pagamento de um extra: para a tela dele, ou para o cadastro de quem ainda não tem conta. */
export async function GET(req: NextRequest) {
  const item = req.nextUrl.searchParams.get("item");
  const user = await currentUser();
  const path = !user ? "/acesso/confirmado?oferta=feita" : item === "protocolo" ? "/protocolo?comprado=1" : "/noite?comprado=1";
  return NextResponse.redirect(new URL(path, req.nextUrl.origin), 303);
}
