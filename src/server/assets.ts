import "server-only";
import type { Db } from "./db";

export const ASSET_KEYS = ["capa-vsl", "projeto"] as const;
export type AssetKey = (typeof ASSET_KEYS)[number];
export const ASSET_DEFAULTS: Record<AssetKey, string> = { "capa-vsl": "/arte/capa-vsl.webp", projeto: "/arte/nucleo-camadas.webp" };
export const MAX_ASSET_BYTES = 3 * 1024 * 1024;

/** Identifica o formato pelos primeiros bytes do arquivo (não confia na extensão nem no cabeçalho enviado). */
export function sniffImage(buf: Uint8Array): "image/webp" | "image/png" | "image/jpeg" | null {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 12 && buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return "image/webp";
  return null;
}

/** Endereço de cada imagem: a enviada pelo editor ou a original do kit. */
export async function assetUrls(db: Db): Promise<Record<AssetKey, string>> {
  const out = { ...ASSET_DEFAULTS };
  try {
    const rows = (await db.query<{ key: AssetKey; updated_at: Date }>(`select key, updated_at from site_assets`)).rows;
    for (const r of rows) out[r.key] = `/api/asset/${r.key}?v=${new Date(r.updated_at).getTime()}`;
  } catch { /* sem a tabela, valem as imagens originais */ }
  return out;
}

export async function saveAsset(db: Db, userId: string, key: AssetKey, data: Uint8Array): Promise<void> {
  const mime = sniffImage(data);
  if (!mime) throw new RangeError("Envie uma imagem PNG, JPEG ou WebP.");
  if (data.length > MAX_ASSET_BYTES) throw new RangeError("A imagem passa de 3 MB.");
  await db.query(
    `insert into site_assets (key, mime, data, bytes, updated_at, updated_by) values ($1, $2, $3, $4, now(), $5)
     on conflict (key) do update set mime = excluded.mime, data = excluded.data, bytes = excluded.bytes, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    [key, mime, Buffer.from(data), data.length, userId]);
}

export async function loadAsset(db: Db, key: string): Promise<{ mime: string; data: Uint8Array } | null> {
  if (!(ASSET_KEYS as readonly string[]).includes(key)) return null;
  const row = (await db.query<{ mime: string; data: Uint8Array }>(`select mime, data from site_assets where key = $1`, [key])).rows[0];
  return row ? { mime: row.mime, data: new Uint8Array(row.data) } : null;
}

export async function removeAsset(db: Db, key: AssetKey): Promise<void> {
  await db.query(`delete from site_assets where key = $1`, [key]);
}
