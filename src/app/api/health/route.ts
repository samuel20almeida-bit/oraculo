import { NextResponse } from "next/server";
import { getModality } from "@/core/modalities";
import { getDb } from "@/server/db";
import { fetchOfficial } from "@/server/official";

export const dynamic = "force-dynamic";

let officialCache: { at: number; ok: boolean } | null = null;

/** Diagnóstico público, sem dados sensíveis: banco e alcance da API do operador. */
export async function GET() {
  const out: Record<string, unknown> = { region: process.env.VERCEL_REGION ?? "local" };
  try {
    const db = await getDb();
    const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from _oraculo_migrations`);
    out.database = { ok: true, driver: db.driver, migrations: rows[0].n };
  } catch (e) {
    // Só a classe do erro: mensagens de conexão podem conter host e usuário.
    const err = e as { code?: string; message?: string };
    out.database = { ok: false, code: err.code ?? null, hint: String(err.message ?? "").replace(/postgres(ql)?:\/\/\S+/g, "[url]").slice(0, 160) };
  }
  if (!officialCache || Date.now() - officialCache.at > 600_000) {
    const r = await fetchOfficial(getModality("mega-sena"));
    officialCache = { at: Date.now(), ok: !!r?.nextContestNumber };
  }
  out.officialApi = { ok: officialCache.ok };
  const healthy = (out.database as { ok: boolean }).ok;
  return NextResponse.json(out, { status: healthy ? 200 : 503 });
}
