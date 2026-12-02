/** Combinatória exata com inteiros de precisão arbitrária (BigInt). */

/** C(n, k): número de maneiras de escolher k elementos entre n, sem ordem. */
export function choose(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0) throw new RangeError("C(n, k) exige inteiros com n ≥ 0");
  if (k < 0 || k > n) return 0n;
  const m = Math.min(k, n - k);
  let r = 1n;
  // Cada produto parcial é divisível por i: r·(n−m+i)/i = C(n−m+i, i).
  for (let i = 1; i <= m; i++) r = (r * BigInt(n - m + i)) / BigInt(i);
  return r;
}

/**
 * Posição (a partir de 1) de uma combinação na ordem lexicográfica de todas
 * as C(n, k) combinações de [min, min+n−1]. Injetiva: cada combinação tem
 * exatamente uma posição entre 1 e C(n, k).
 */
export function rankCombination(sorted: number[], min: number, n: number): bigint {
  const k = sorted.length;
  let rank = 0n;
  let prev = -1; // índice (base 0) do elemento anterior
  for (let i = 0; i < k; i++) {
    const idx = sorted[i] - min;
    for (let j = prev + 1; j < idx; j++) rank += choose(n - 1 - j, k - 1 - i);
    prev = idx;
  }
  return rank + 1n;
}

/** Operação inversa de `rankCombination`. */
export function unrankCombination(rank: bigint, min: number, n: number, k: number): number[] {
  let r = rank - 1n;
  const out: number[] = [];
  let j = 0;
  for (let i = 0; i < k; i++) {
    for (;; j++) {
      const c = choose(n - 1 - j, k - 1 - i);
      if (r < c) { out.push(min + j); j++; break; }
      r -= c;
    }
  }
  return out;
}

export function gcd(a: bigint, b: bigint): bigint {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
}

/** Inteiro com separador de milhar pt-BR: 50063860n → "50.063.860". */
export function formatBig(x: bigint | string): string {
  return String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Quociente a/b arredondado ao inteiro mais próximo. */
export function roundDiv(a: bigint, b: bigint): bigint {
  return (a + b / 2n) / b;
}
