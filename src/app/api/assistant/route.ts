import { NextResponse } from "next/server";
import { z } from "zod";
import { assistantAllowed, assistantConfigured, DAILY_LIMIT, MAX_CHARS, MAX_TURNS, recordUsage, simulationContext, streamAnswer, usageToday } from "@/server/assistant";
import { fail, handler, rateLimited } from "@/server/http";
import { getSimulation } from "@/server/services";

export const maxDuration = 60;

const schema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(MAX_CHARS * 4),
  })).min(1).max(MAX_TURNS),
  simulationId: z.string().max(60).optional(),
});

/** Resposta em fluxo: uma linha JSON por evento ({t} trecho · {error} · {done}). */
export const POST = handler({ schema }, async ({ req, db, user, body }) => {
  if (!assistantConfigured()) return fail("O assistente ainda não foi ativado.", 503, "indisponivel");
  if (!(await assistantAllowed(db, user))) return fail("O Assistente não faz parte desta conta.", 402, "assistente");
  if (rateLimited(req, "assistant", 12)) return fail("Muitas perguntas em sequência. Aguarde um minuto.", 429, "limite");
  const last = body.messages[body.messages.length - 1];
  if (last.role !== "user" || body.messages[0].role !== "user") return fail("A conversa precisa terminar com uma pergunta.", 400, "conversa");
  if (last.content.length > MAX_CHARS) return fail(`A pergunta pode ter até ${MAX_CHARS} caracteres.`, 400, "tamanho");
  if (await usageToday(db, user.id) >= DAILY_LIMIT) return fail(`Você chegou ao limite de ${DAILY_LIMIT} perguntas por dia. Volte amanhã.`, 429, "limite-diario");
  const simulation = body.simulationId ? await getSimulation(db, user.id, body.simulationId) : null;
  await recordUsage(db, user.id);

  const encoder = new TextEncoder();
  const events = streamAnswer(body.messages, simulation ? simulationContext(simulation) : null, req.signal);
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await events.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
    },
    async cancel() { await events.return(undefined); },
  });
  return new NextResponse(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
});
