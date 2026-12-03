import { NextResponse } from "next/server";
import { getModality } from "@/core/modalities";
import { getDb } from "@/server/db";
import { loadDraws } from "@/server/draws";
import { probeOfficial } from "@/server/official";
import { assistantConfigured } from "@/server/assistant";
import { emailConfigured } from "@/server/email";

export const dynamic = "force-dynamic";

let officialCache: { at: number; probe: Awaited<ReturnType<typeof probeOfficial>> } | null = null;

/** Diagnóstico público, sem dados sensíveis: banco e alcance da API do operador. */
export async function GET() {
  const out: Record<string, unknown> = { region: process.env.VERCEL_REGION ?? "local" };
  try {
    const db = await getDb();
    const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from _oraculo_migrations`);
    out.database = { ok: true, driver: db.driver, migrations: rows[0].n };
    const last = (await loadDraws(db)).at(-1)!;
    out.draws = { modality: "mega-sena", lastContest: last.contest, lastDate: last.date };
  } catch (e) {
    // Só a classe do erro: mensagens de conexão podem conter host e usuário.
    const err = e as { code?: string; message?: string };
    out.database = { ok: false, code: err.code ?? null, hint: String(err.message ?? "").replace(/postgres(ql)?:\/\/\S+/g, "[url]").slice(0, 160) };
  }
  if (!officialCache || Date.now() - officialCache.at > 600_000) {
    officialCache = { at: Date.now(), probe: await probeOfficial(getModality("mega-sena")) };
  }
  out.officialApi = { ok: officialCache.probe.parsed, ...officialCache.probe };
  out.email = emailConfigured();
  out.assistant = assistantConfigured();
  const healthy = (out.database as { ok: boolean }).ok;
  return NextResponse.json(out, { status: healthy ? 200 : 503 });
}
