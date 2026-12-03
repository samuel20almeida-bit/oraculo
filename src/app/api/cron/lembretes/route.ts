import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runReminders } from "@/server/bets";
import { getDb } from "@/server/db";
import { syncDraws } from "@/server/draws";
import { emailConfigured } from "@/server/email";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Endereço público do site, para os links dos e-mails. */
function baseUrl(req: NextRequest): string {
  const fixed = process.env.ORACULO_PUBLIC_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  return (fixed || req.nextUrl.origin).replace(/\/$/, "");
}

/** Chamada diária do agendador da Vercel, que envia `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: { message: "Não autorizado.", code: "auth" } }, { status: 401 });
  }
  const db = await getDb();
  // Concursos novos primeiro: os jogos registrados para eles já saem conferidos nos lembretes.
  const draws = await syncDraws(db).catch((e: Error) => ({ error: e.message }));
  if (!emailConfigured()) return NextResponse.json({ draws, error: { message: "Envio de e-mail não configurado.", code: "email" } }, { status: 503 });
  return NextResponse.json({ draws, ...(await runReminders(db, baseUrl(req))) });
}
