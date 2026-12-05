import { z } from "zod";
import { isDay } from "@/core/bets";
import { MAX_PLAN_GAMES } from "@/core/bolao";
import { addMember, addSyndicateGames, createSyndicate, planSyndicateGames, repeatSyndicate, deleteSyndicate, removeMember, setSharing, updateMember, updateSyndicate } from "@/server/bets";
import { fail, handler, rateLimited } from "@/server/http";

const id = z.string().uuid();
const name = z.string().trim().min(1).max(80);
const cents = z.number().int().min(0).max(100_000_000_000);
const quotas = z.number().int().min(1).max(10_000);

const day = z.string().refine(isDay, "data inválida");
const modalityId = z.string().max(60);

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), name, quotaCents: cents.nullish() }),
  z.object({ action: z.literal("update"), id, name: name.optional(), quotaCents: cents.nullable().optional(), prizeCents: cents.nullable().optional() }),
  z.object({ action: z.literal("delete"), id }),
  z.object({ action: z.literal("repeat"), id }),
  z.object({ action: z.literal("share"), id, on: z.boolean() }),
  z.object({ action: z.literal("member-add"), id, name, quotas }),
  z.object({ action: z.literal("member-update"), memberId: id, paid: z.boolean().optional(), quotas: quotas.optional() }),
  z.object({ action: z.literal("member-remove"), memberId: id }),
  z.object({ action: z.literal("plan"), id, modalityId, drawDate: day, people: z.number().int().min(1).max(1000), perPersonCents: z.number().int().min(1).max(100_000_000), avoidDates: z.boolean() }),
  z.object({ action: z.literal("games-add"), id, modalityId, drawDate: day, games: z.array(z.array(z.number().int().min(0).max(999)).min(1).max(100)).min(1).max(MAX_PLAN_GAMES) }),
]);

export const POST = handler({ schema }, async ({ req, db, user, body }) => {
  if (rateLimited(req, "syndicates", 90)) return fail("Muitas operações em sequência. Aguarde um minuto.", 429, "limite");
  switch (body.action) {
    case "create": return { id: (await createSyndicate(db, user.id, body.name, body.quotaCents ?? null)).id };
    case "update": await updateSyndicate(db, user.id, body.id, body); return { ok: true };
    case "repeat": return { id: (await repeatSyndicate(db, user.id, body.id)).id };
    case "delete": await deleteSyndicate(db, user.id, body.id); return { ok: true };
    case "share": return { token: await setSharing(db, user.id, body.id, body.on) };
    case "member-add": await addMember(db, user.id, body.id, body.name, body.quotas); return { ok: true };
    case "member-update": await updateMember(db, user.id, body.memberId, body); return { ok: true };
    case "member-remove": await removeMember(db, user.id, body.memberId); return { ok: true };
    case "plan": return planSyndicateGames(db, user.id, body);
    case "games-add": return { added: await addSyndicateGames(db, user.id, body) };
  }
});
