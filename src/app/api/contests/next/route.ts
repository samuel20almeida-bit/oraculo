import { z } from "zod";
import { handler } from "@/server/http";
import { nextContest } from "@/server/services";

const schema = z.object({ modality: z.string().max(60), environment: z.enum(["real", "ficcional"]) });

export const GET = handler({ schema }, async ({ db, body }) => nextContest(db, body.environment, body.modality));
