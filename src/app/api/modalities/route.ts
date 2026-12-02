import { listModalities } from "@/core/modalities";
import { handler } from "@/server/http";

export const GET = handler({ auth: false }, async () => ({ modalities: listModalities() }));
