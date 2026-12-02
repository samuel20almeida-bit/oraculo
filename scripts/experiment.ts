/**
 * Ambiente de experimentação em linha de comando. Reproduzível: a mesma
 * semente gera os mesmos números. Uso: npm run experiment -- [semente]
 */
import { investigate } from "../src/core/athena";
import { precisionSweep, twinHistory } from "../src/core/chronos";
import { lyapunovExponent, predictabilityHorizon } from "../src/core/laplace";
import { sampleWithoutReplacement, seededRng } from "../src/core/math/rng";
import { getModality } from "../src/core/modalities";
import { evaluateModels } from "../src/core/quantum";

const seed = process.argv[2] ?? "laplace";
const f = (n: number, d = 2) => n.toFixed(d);
console.log(`# Experimentos ORÁCULO · semente "${seed}"\n`);

const lambda = lyapunovExponent([1, 1, 20]);
console.log(`LAPLACE  expoente de Lyapunov λ = ${f(lambda, 3)}`);
for (const e of [1e-12, 1e-9, 1e-6, 1e-3]) console.log(`         ε = ${e.toExponential(0)} → horizonte t* = ${f(predictabilityHorizon(e, lambda), 1)}`);

for (const id of ["mega-sena", "lotofacil", "quina", "dupla-sena", "lotomania"]) {
  const m = getModality(id);
  const s = precisionSweep(m, [0, 1e-12, 1e-9, 1e-6, 1e-3, 1], 200, seed);
  console.log(`\nCHRONOS  ${m.name}: acaso = ${f(s.chanceMeanHits)} de ${s.maxHits}`);
  for (const r of s.rows) console.log(`         ε = ${r.epsilon === 0 ? "0    " : r.epsilon.toExponential(0)} → ${f(r.meanHits)} acertos · exata em ${f(r.exactRate * 100, 1)}%`);
}

const mega = getModality("mega-sena");
const rng = seededRng(`controle|${seed}`);
const datasets: Record<string, number[][]> = {
  "gêmeo digital": twinHistory(mega, 1000, seed),
  "controle uniforme": Array.from({ length: 1000 }, () => sampleWithoutReplacement(rng, 1, 60, 6)),
};
for (const [name, history] of Object.entries(datasets)) {
  console.log(`\nATHENA   Mega-Sena · ${name} (1000 sorteios)`);
  for (const r of investigate(history, 1, 60).results) console.log(`         ${r.id.padEnd(20)} estat = ${f(r.statistic).padStart(7)} · p = ${f(r.pValue, 4)} · ${r.verdict}`);
  const q = evaluateModels(history, 1, 60, 6, seed);
  console.log(`QUANTUM  ${name}: acaso = ${f(q.rows[0].chanceMeanHits, 3)}`);
  for (const r of q.rows) console.log(`         ${r.modelId.padEnd(20)} média = ${f(r.meanHits, 3)} · z = ${f(r.z).padStart(5)} · p aj. = ${f(r.pAdjusted, 3)} · ${r.verdict}`);
  console.log(`         → ${q.rationale}`);
}
