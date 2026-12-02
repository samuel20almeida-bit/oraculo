import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AuthError, currentUser, type User } from "./auth";
import { getDb, type Db } from "./db";
import { ServiceError } from "./services";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (message: string, status = 400, code = "invalido") => json({ error: { message, code } }, status);

const hits = new Map<string, { n: number; reset: number }>();

/** Limite simples por IP (memória do processo) para rotas sensíveis. */
export function rateLimited(req: NextRequest, bucket: string, max = 10, windowMs = 60_000): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  return ++cur.n > max;
}

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // chamadas servidor-a-servidor e testes
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

interface Ctx<T> {
  req: NextRequest;
  db: Db;
  user: User;
  body: T;
}

/** Envolve um handler: origem, sessão, validação do corpo e erros estruturados. */
export function handler<S extends z.ZodType>(
  opts: { schema?: S; auth?: boolean },
  fn: (ctx: Ctx<z.infer<S>>) => Promise<unknown>,
) {
  return async (req: NextRequest) => {
    try {
      if (req.method !== "GET" && !sameOrigin(req)) return fail("Origem não permitida.", 403, "origem");
      const user = opts.auth === false ? null : await currentUser();
      if (opts.auth !== false && !user) return fail("Sessão expirada. Entre novamente.", 401, "sessao");
      let body: unknown = undefined;
      if (opts.schema) {
        const raw = req.method === "GET" ? Object.fromEntries(req.nextUrl.searchParams) : await req.json().catch(() => null);
        const parsed = opts.schema.safeParse(raw);
        if (!parsed.success) {
          const first = parsed.error.issues[0];
          return fail(`${first.path.join(".") || "corpo"}: ${first.message}`, 400, "validacao");
        }
        body = parsed.data;
      }
      const data = await fn({ req, db: await getDb(), user: user as User, body: body as z.infer<S> });
      return data instanceof NextResponse ? data : json(data ?? { ok: true });
    } catch (e) {
      if (e instanceof ServiceError) return fail(e.message, e.status, e.code);
      if (e instanceof AuthError) return fail(e.message, 400, "auth");
      console.error("[oraculo] erro interno", e);
      return fail("Erro interno. Nada foi registrado.", 500, "interno");
    }
  };
}
