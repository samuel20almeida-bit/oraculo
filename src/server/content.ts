import "server-only";
import { DEFAULT_PAGE_CONTENT, mergePageContent, pageContentSchema, type PageContent } from "@/content/pagina";
import type { Db } from "./db";

const KEY = "pagina";

/** Conteúdo em uso na página: o salvo no editor sobre o texto original. */
export async function getPageContent(db: Db): Promise<PageContent> {
  try {
    const row = (await db.query<{ value: unknown }>(`select value from site_content where key = $1`, [KEY])).rows[0];
    return mergePageContent(row?.value);
  } catch {
    // Banco indisponível ou migração ainda não aplicada: a página abre com o texto original.
    return DEFAULT_PAGE_CONTENT;
  }
}

export async function pageContentInfo(db: Db): Promise<{ edited: boolean; updatedAt: Date | null; versions: number }> {
  const row = (await db.query<{ updated_at: Date }>(`select updated_at from site_content where key = $1`, [KEY])).rows[0];
  const versions = Number((await db.query<{ n: number }>(`select count(*)::int as n from site_content_history where key = $1`, [KEY])).rows[0].n);
  return { edited: !!row, updatedAt: row?.updated_at ?? null, versions };
}

export async function savePageContent(db: Db, userId: string, input: unknown): Promise<PageContent> {
  const content = pageContentSchema.parse(input);
  const json = JSON.stringify(content);
  await db.query(
    `insert into site_content (key, value, updated_at, updated_by) values ($1, $2::jsonb, now(), $3)
     on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    [KEY, json, userId]);
  await db.query(`insert into site_content_history (key, value, saved_by) values ($1, $2::jsonb, $3)`, [KEY, json, userId]);
  return content;
}

/** Volta ao texto original. O histórico de versões é mantido. */
export async function resetPageContent(db: Db): Promise<void> {
  await db.query(`delete from site_content where key = $1`, [KEY]);
}

/** Restaura a versão salva imediatamente anterior à atual, se existir. */
export async function undoPageContent(db: Db, userId: string): Promise<PageContent | null> {
  const rows = (await db.query<{ value: unknown }>(
    `select value from site_content_history where key = $1 order by id desc limit 2`, [KEY])).rows;
  if (rows.length < 2) return null;
  return savePageContent(db, userId, mergePageContent(rows[1].value));
}
