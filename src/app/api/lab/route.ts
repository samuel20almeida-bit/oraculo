import { z } from "zod";
import { MAX_TRIALS } from "@/core/montecarlo";
import { fail, handler, rateLimited } from "@/server/http";
import { labHypotheses, labModels, labMonteCarlo, labPrecision, labSensitivity } from "@/server/services";

const schema = z.object({
  experiment: z.enum(["montecarlo", "sensibilidade", "precisao", "hipoteses", "modelos"]),
  modalityId: z.string().max(60),
  dataset: z.enum(["gemeo-digital", "controle-uniforme"]).default("controle-uniforme"),
  epsilon: z.number().gt(0).max(1).default(1e-9),
  trials: z.number().int().min(100).max(MAX_TRIALS).default(20_000),
  seed: z.string().trim().min(1).max(40).default("laplace"),
});

export const POST = handler({ schema }, async ({ req, db, user, body }) => {
  if (rateLimited(req, "lab", 30)) return fail("Muitos experimentos em sequência. Aguarde um minuto.", 429, "limite");
  switch (body.experiment) {
    case "montecarlo": return { montecarlo: labMonteCarlo(body.modalityId, body.trials, body.seed) };
    case "sensibilidade": return { sensitivity: labSensitivity(body.modalityId, body.epsilon, body.seed) };
    case "precisao": return { precision: labPrecision(body.modalityId, body.seed) };
    case "hipoteses": return { hypotheses: labHypotheses(body.modalityId, body.dataset, body.seed) };
    case "modelos": return { models: await labModels(db, user.id, body.modalityId, body.dataset, body.seed) };
  }
});
