/** Aplica as migrações em DATABASE_URL (PostgreSQL/Supabase). Uso: npm run db:migrate */
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Defina DATABASE_URL. Sem ela, a aplicação usa PGlite local e migra sozinha.");
  const pool = new Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false } });
  await pool.query(`create table if not exists _oraculo_migrations (name text primary key, applied_at timestamptz not null default now())`);
  const applied = new Set((await pool.query(`select name from _oraculo_migrations`)).rows.map((r) => r.name));
  const dir = path.join(process.cwd(), "supabase", "migrations");
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    if (applied.has(f)) { console.log(`= ${f} (já aplicada)`); continue; }
    await pool.query(fs.readFileSync(path.join(dir, f), "utf8"));
    await pool.query(`insert into _oraculo_migrations (name) values ($1)`, [f]);
    console.log(`+ ${f}`);
  }
  await pool.end();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
