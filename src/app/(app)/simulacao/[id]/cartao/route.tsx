import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { formatBig } from "@/core/math/combinatorics";
import { formatNumber, getModality, hasModality } from "@/core/modalities";
import { dateTime } from "@/lib/format";
import { currentUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { getSimulation } from "@/server/services";

const W = 1080, H = 1350;
const C = { obsidian: "#050505", surface: "#141414", line: "#282828", ivory: "#f4f2ea", mute: "#a1a1a1", gold: "#d9bc75" };

let fonts: { name: string; data: ArrayBuffer; weight: 400 | 700; style: "normal" }[] | null = null;
function loadFonts() {
  return (fonts ??= ([400, 700] as const).map((weight) => {
    const buf = fs.readFileSync(path.join(process.cwd(), "node_modules", "@fontsource", "dejavu-mono", "files", `dejavu-mono-latin-${weight}-normal.woff`));
    return { name: "DejaVu Mono", data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, weight, style: "normal" as const };
  }));
}

/** Cartão em imagem (4:5) de um registro, para compartilhar. Só o dono do registro o obtém. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: { message: "Sessão expirada." } }, { status: 401 });
  const s = await getSimulation(await getDb(), user.id, (await params).id);
  if (!s || !hasModality(s.modality_id)) return NextResponse.json({ error: { message: "Registro não encontrado." } }, { status: 404 });
  const m = getModality(s.modality_id);
  const main = m.pools[0];
  const many = s.combination[0].length > 20;
  const plate = many ? { w: 78, h: 78, font: 34 } : s.combination[0].length > 7 ? { w: 104, h: 112, font: 46 } : { w: 132, h: 148, font: 62 };

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", alignItems: "center", background: C.obsidian, color: C.ivory, fontFamily: "DejaVu Mono", padding: "84px 72px", position: "relative" }}>
        {/* a esfera, sugerida por um disco com luz de recorte */}
        <div style={{ position: "absolute", top: -330, left: 140, width: 800, height: 800, borderRadius: 800, display: "flex", background: "radial-gradient(circle at 70% 78%, rgba(217,188,117,.30), rgba(217,188,117,.05) 42%, rgba(5,5,5,0) 62%)" }} />
        <div style={{ position: "absolute", top: -250, left: 220, width: 640, height: 640, borderRadius: 640, display: "flex", background: "#070707", boxShadow: "0 26px 70px -12px rgba(217,188,117,.55), inset 0 -3px 0 rgba(255,226,174,.75)" }} />

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 300 }}>
          <div style={{ fontSize: 44, letterSpacing: 22, color: C.ivory, marginRight: -22 }}>ORÁCULO</div>
          <div style={{ fontSize: 20, letterSpacing: 9, color: C.gold, marginTop: 14, marginRight: -9 }}>PROJETO LAPLACE</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 78, flexGrow: 1 }}>
          <div style={{ fontSize: 30, color: C.mute }}>Simulação concluída.</div>
          <div style={{ fontSize: 56, marginTop: 10 }}>{m.name}</div>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: many ? 10 : 16, marginTop: 48, maxWidth: 940 }}>
            {s.combination[0].map((n) => (
              <div key={n} style={{ width: plate.w, height: plate.h, display: "flex", alignItems: "center", justifyContent: "center", fontSize: plate.font, borderRadius: 18, border: `2px solid ${C.line}`, background: "linear-gradient(180deg, #1a1a1a, #0c0c0c)", boxShadow: "inset 0 -3px 0 rgba(217,188,117,.6)" }}>
                {formatNumber(main, n)}
              </div>
            ))}
          </div>
          {m.pools.slice(1).map((p, i) => (
            <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 30, fontSize: 34, color: C.gold }}>
              <span style={{ color: C.mute, fontSize: 26 }}>{p.label}</span>
              <span>{s.combination[i + 1].map((n) => p.valueLabels?.[n] ?? formatNumber(p, n)).join(" · ")}</span>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", borderTop: `2px solid ${C.line}`, paddingTop: 34 }}>
          <div style={{ display: "flex", fontSize: 30 }}>
            <span style={{ color: C.mute }}>1 em&nbsp;</span>
            <span style={{ color: C.gold, fontWeight: 700 }}>{formatBig(s.one_in)}</span>
          </div>
          <div style={{ fontSize: 22, color: C.mute, marginTop: 14 }}>{`Experimento ${s.code} · ${dateTime(s.created_at)}`}</div>
          <div style={{ fontSize: 16, color: "#6b6b6b", marginTop: 12 }}>{`sha256 ${s.record_hash.slice(0, 32)}…`}</div>
        </div>
      </div>
    ),
    { width: W, height: H, fonts: loadFonts(), headers: { "cache-control": "private, no-store" } },
  );
}
