import { z } from "zod";
import { handler } from "@/server/http";
import { budgetStatus, updateBudget } from "@/server/services";

const schema = z.object({
  limitCents: z.number().int().min(0).max(100_000_00).nullable(),
  block: z.boolean(),
});

export const GET = handler({}, async ({ db, user }) => ({ budget: await budgetStatus(db, user) }));

export const PUT = handler({ schema }, async ({ db, user, body }) => {
  await updateBudget(db, user.id, body.limitCents, body.block);
  return { budget: await budgetStatus(db, { ...user, monthly_budget_cents: body.limitCents, budget_block: body.block }) };
});
