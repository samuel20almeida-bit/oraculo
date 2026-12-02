import "server-only";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "./db";

const COOKIE = "oraculo_session";
const SESSION_DAYS = 30;

export interface User {
  id: string;
  email: string;
  name: string;
  access_status: "demonstracao" | "ativo" | "expirado";
  default_environment: "real" | "ficcional";
  play_sequence: boolean;
  reduce_motion: boolean;
  sound: boolean;
  haptics: boolean;
  monthly_budget_cents: number | null;
  budget_block: boolean;
  created_at: Date;
}

const USER_COLUMNS = `id, email, name, access_status, default_environment, play_sequence, reduce_motion, sound, haptics, monthly_budget_cents, budget_block, created_at`;

function scrypt(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, keyHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !keyHex) return false;
  const key = await scrypt(password, Buffer.from(saltHex, "hex"));
  const expected = Buffer.from(keyHex, "hex");
  return key.length === expected.length && timingSafeEqual(key, expected);
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export class AuthError extends Error {}

export async function register(email: string, name: string, password: string): Promise<User> {
  const db = await getDb();
  const normalized = email.trim().toLowerCase();
  const existing = await db.query(`select 1 from users where email = $1`, [normalized]);
  if (existing.rows.length) throw new AuthError("Já existe uma conta com este e-mail.");
  const { rows } = await db.query<User>(
    `insert into users (email, name, password_hash) values ($1, $2, $3) returning ${USER_COLUMNS}`,
    [normalized, name.trim(), await hashPassword(password)],
  );
  return rows[0];
}

export async function authenticate(email: string, password: string): Promise<User> {
  const db = await getDb();
  const { rows } = await db.query<User & { password_hash: string }>(
    `select ${USER_COLUMNS}, password_hash from users where email = $1`,
    [email.trim().toLowerCase()],
  );
  const row = rows[0];
  // Verifica sempre um hash para não revelar, pelo tempo, se o e-mail existe.
  const ok = await verifyPassword(password, row?.password_hash ?? "scrypt$00$00");
  if (!row || !ok) throw new AuthError("E-mail ou senha incorretos.");
  const { password_hash: _omit, ...user } = row;
  void _omit;
  return user;
}

export async function startSession(userId: string): Promise<void> {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.query(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, $3)`, [hashToken(token), userId, expires]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.ORACULO_INSECURE_COOKIES !== "1",
    path: "/",
    expires,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.query(`delete from sessions where token_hash = $1`, [hashToken(token)]);
  }
  store.delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const { rows } = await db.query<User>(
    `select ${USER_COLUMNS.split(", ").map((c) => `u.${c}`).join(", ")}
       from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

/** Para páginas: redireciona à tela de entrada se não houver sessão. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/entrar");
  return user;
}

export async function getUserById(id: string): Promise<User | null> {
  const db = await getDb();
  return (await db.query<User>(`select ${USER_COLUMNS} from users where id = $1`, [id])).rows[0] ?? null;
}
