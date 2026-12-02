import { endSession } from "@/server/auth";
import { handler } from "@/server/http";

export const POST = handler({ auth: false }, async () => {
  await endSession();
  return { ok: true };
});
