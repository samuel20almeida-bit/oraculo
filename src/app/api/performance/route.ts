import { handler } from "@/server/http";
import { performanceSummary, verifyChain } from "@/server/services";

export const GET = handler({}, async ({ db, user }) => ({
  performance: await performanceSummary(db, user.id),
  ledger: await verifyChain(db, user.id),
}));
