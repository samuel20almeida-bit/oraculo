/** Funções estatísticas usadas por ATHENA, QUANTUM e VERITAS. */

export function lnGamma(x: number): number {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (const cj of c) ser += cj / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

/** Gama incompleta regularizada superior Q(a, x). */
export function gammaQ(a: number, x: number): number {
  if (x <= 0) return 1;
  if (x < a + 1) {
    let ap = a, sum = 1 / a, del = sum;
    for (let n = 0; n < 500; n++) {
      ap += 1; del *= x / ap; sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-14) break;
    }
    return 1 - sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
  }
  let b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h;
}

/** P(X² >= x) para qui-quadrado com `df` graus de liberdade. */
export function chi2Sf(x: number, df: number): number {
  return gammaQ(df / 2, x / 2);
}

/** P(Z >= z) para a normal padrão. */
export function normSf(z: number): number {
  return 0.5 * gammaQ(0.5, (z * z) / 2) * (z >= 0 ? 1 : -1) + (z >= 0 ? 0 : 1);
}

export function twoSidedP(z: number): number {
  return Math.min(1, 2 * normSf(Math.abs(z)));
}

export function lnChoose(n: number, k: number): number {
  if (k < 0 || k > n) return -Infinity;
  return lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1);
}

/**
 * Distribuição hipergeométrica: acertos ao marcar `pick` números quando
 * `drawn` de `size` são sorteados. Esta é a referência exata de acaso puro.
 */
export function hypergeomPmf(size: number, drawn: number, pick: number, hits: number): number {
  if (hits < Math.max(0, pick + drawn - size) || hits > Math.min(pick, drawn)) return 0;
  return Math.exp(lnChoose(drawn, hits) + lnChoose(size - drawn, pick - hits) - lnChoose(size, pick));
}

export function hypergeomMean(size: number, drawn: number, pick: number): number {
  return (pick * drawn) / size;
}

export function hypergeomVar(size: number, drawn: number, pick: number): number {
  if (size <= 1) return 0;
  const p = drawn / size;
  return pick * p * (1 - p) * ((size - pick) / (size - 1));
}

export function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}
