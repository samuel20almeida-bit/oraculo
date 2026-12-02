import "server-only";
import fs from "node:fs";
import path from "node:path";

/**
 * Camada de acesso ao PostgreSQL.
 *  · DATABASE_URL definido → PostgreSQL remoto (ex.: Supabase) via `pg`.
 *  · caso contrário        → PGlite (PostgreSQL em WASM) persistido em disco.
 * Os dois falam o mesmo SQL, então as migrações e as consultas são únicas.
 */
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
  readonly driver: "postgres" | "pglite";
}

const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");

export async function migrate(db: Db): Promise<string[]> {
  await db.exec(`create table if not exists _oraculo_migrations (name text primary key, applied_at timestamptz not null default now())`);
  const applied = new Set((await db.query<{ name: string }>(`select name from _oraculo_migrations`)).rows.map((r) => r.name));
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
  const ran: string[] = [];
  for (const f of files) {
    if (applied.has(f)) continue;
    await db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf8"));
    await db.query(`insert into _oraculo_migrations (name) values ($1) on conflict do nothing`, [f]);
    ran.push(f);
  }
  return ran;
}

export async function createPgliteDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dataDir) fs.mkdirSync(dataDir, { recursive: true });
  const pg = new PGlite(dataDir);
  await pg.waitReady;
  return {
    driver: "pglite",
    query: async <T>(sql: string, params?: unknown[]) => ({ rows: (await pg.query<T>(sql, params)).rows }),
    exec: async (sql) => { await pg.exec(sql); },
    close: () => pg.close(),
  };
}

/** DATABASE_URL, ou as variáveis que a integração Supabase/Postgres da Vercel injeta. */
export function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING || undefined;
}

async function createPostgresDb(rawUrl: string): Promise<Db> {
  const { Pool } = await import("pg");
  // `sslmode` na URL sobrepõe a opção `ssl` abaixo e faz o pg exigir a cadeia completa,
  // que o pooler do Supabase não apresenta. O TLS continua ligado pela opção `ssl`.
  const parsed = new URL(rawUrl);
  parsed.searchParams.delete("sslmode");
  parsed.searchParams.delete("supa");
  const url = parsed.toString();
  const pool = new Pool({ connectionString: url, max: process.env.VERCEL ? 2 : 5, ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false } });
  return {
    driver: "postgres",
    query: async <T>(sql: string, params?: unknown[]) => ({ rows: (await pool.query(sql, params)).rows as T[] }),
    exec: async (sql) => { await pool.query(sql); },
    close: () => pool.end(),
  };
}

const g = globalThis as unknown as { __oraculoDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!g.__oraculoDb) {
    g.__oraculoDb = (async () => {
      const url = databaseUrl();
      if (url) {
        const db = await createPostgresDb(url);
        if (process.env.ORACULO_AUTO_MIGRATE === "1") await migrate(db);
        return db;
      }
      if (process.env.VERCEL) {
        // Em serverless o disco é efêmero: sem PostgreSQL externo os registros se perderiam.
        throw new Error("DATABASE_URL não configurado: em produção serverless é obrigatório um PostgreSQL externo.");
      }
      const db = await createPgliteDb(process.env.ORACULO_DATA_DIR ?? path.join(process.cwd(), ".data", "pglite"));
      await migrate(db);
      return db;
    })();
    g.__oraculoDb.catch(() => { g.__oraculoDb = undefined; });
  }
  return g.__oraculoDb;
}
