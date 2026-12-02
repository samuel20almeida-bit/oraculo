import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/server/auth";
import { ASSET_KEYS, loadAsset, MAX_ASSET_BYTES, removeAsset, saveAsset, type AssetKey } from "@/server/assets";
import { getDb } from "@/server/db";
import { isAdmin } from "@/server/tracking";

const keyOf = (req: NextRequest) => req.nextUrl.pathname.split("/").at(-1) ?? "";
const fail = (message: string, status: number) => NextResponse.json({ error: { message, code: "imagem" } }, { status });

/** Serve a imagem enviada pelo editor. O endereço muda a cada troca (?v=), então pode ficar em cache. */
export async function GET(req: NextRequest) {
  const asset = await loadAsset(await getDb(), keyOf(req));
  if (!asset) return fail("Imagem não encontrada.", 404);
  return new NextResponse(Buffer.from(asset.data), {
    headers: { "content-type": asset.mime, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
  });
}

async function admin(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && new URL(origin).host !== host) return null;
  const user = await currentUser();
  const db = await getDb();
  return user && (await isAdmin(db, user)) ? { user, db } : null;
}

/** Troca a imagem (corpo = bytes do arquivo). Só quem administra o site. */
export async function PUT(req: NextRequest) {
  const ctx = await admin(req);
  if (!ctx) return fail("Sem permissão para editar a página.", 403);
  const key = keyOf(req);
  if (!(ASSET_KEYS as readonly string[]).includes(key)) return fail("Imagem desconhecida.", 404);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_ASSET_BYTES) return fail("A imagem passa de 3 MB.", 413);
  const data = new Uint8Array(await req.arrayBuffer());
  try {
    await saveAsset(ctx.db, ctx.user.id, key as AssetKey, data);
  } catch (e) {
    if (e instanceof RangeError) return fail(e.message, 400);
    throw e;
  }
  return NextResponse.json({ ok: true });
}

/** Volta à imagem original do kit. */
export async function DELETE(req: NextRequest) {
  const ctx = await admin(req);
  if (!ctx) return fail("Sem permissão para editar a página.", 403);
  const key = keyOf(req);
  if (!(ASSET_KEYS as readonly string[]).includes(key)) return fail("Imagem desconhecida.", 404);
  await removeAsset(ctx.db, key as AssetKey);
  return NextResponse.json({ ok: true });
}
