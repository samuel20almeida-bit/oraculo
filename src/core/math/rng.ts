import { createHash, randomInt } from "node:crypto";

/** Fonte de aleatoriedade: devolve um inteiro uniforme em [0, n). */
export interface Rng {
  int(n: number): number;
  /** Uniforme em [0, 1). */
  float(): number;
  readonly kind: "csprng" | "seeded";
}

/** CSPRNG do sistema — usado no ambiente real (sem viés de módulo). */
export const systemRng: Rng = {
  kind: "csprng",
  int: (n) => randomInt(n),
  float: () => randomInt(2 ** 32) / 2 ** 32,
};

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

/** PRNG determinístico (xoshiro128**) para experimentos reproduzíveis. */
export function seededRng(seed: string): Rng {
  const h = createHash("sha256").update(seed).digest();
  const s = new Uint32Array([h.readUInt32LE(0), h.readUInt32LE(4), h.readUInt32LE(8), h.readUInt32LE(12)]);
  const rotl = (x: number, k: number) => ((x << k) | (x >>> (32 - k))) >>> 0;
  const next = () => {
    const result = (Math.imul(rotl(Math.imul(s[1], 5) >>> 0, 7), 9)) >>> 0;
    const t = (s[1] << 9) >>> 0;
    s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3];
    s[2] ^= t;
    s[3] = rotl(s[3], 11);
    return result;
  };
  return {
    kind: "seeded",
    float: () => next() / 2 ** 32,
    int: (n) => {
      // Amostragem por rejeição: elimina viés de módulo.
      const limit = Math.floor(2 ** 32 / n) * n;
      let x = next();
      while (x >= limit) x = next();
      return x % n;
    },
  };
}

/** Amostra `k` valores distintos de [min, max] (Fisher–Yates parcial). */
export function sampleWithoutReplacement(rng: Rng, min: number, max: number, k: number): number[] {
  const pool: number[] = [];
  for (let v = min; v <= max; v++) pool.push(v);
  for (let i = 0; i < k; i++) {
    const j = i + rng.int(pool.length - i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, k).sort((a, b) => a - b);
}

/** Amostragem ponderada sem reposição (pesos > 0). */
export function weightedSampleWithoutReplacement(rng: Rng, values: number[], weights: number[], k: number): number[] {
  const vals = [...values];
  const w = [...weights];
  const out: number[] = [];
  for (let i = 0; i < k; i++) {
    let total = 0;
    for (const x of w) total += x;
    let r = rng.float() * total;
    let idx = 0;
    for (; idx < w.length - 1; idx++) {
      r -= w[idx];
      if (r < 0) break;
    }
    out.push(vals[idx]);
    vals.splice(idx, 1);
    w.splice(idx, 1);
  }
  return out.sort((a, b) => a - b);
}
