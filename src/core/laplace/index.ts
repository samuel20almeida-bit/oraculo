/**
 * NÚCLEO 01 — LAPLACE · Motor de causalidade
 *
 * Modela um sistema dinâmico determinístico (atrator de Lorenz) e quantifica
 * a influência das condições iniciais: dado o estado exato, o futuro é
 * calculável (Laplace); dado um estado com erro ε, o erro cresce como
 * ε·e^(λt) até saturar (Lorenz), o que fixa um horizonte de previsibilidade.
 *
 * Usa apenas + − × ÷ em IEEE-754, portanto é reproduzível bit a bit.
 */

export type Vec3 = [number, number, number];

export const LORENZ = { sigma: 10, rho: 28, beta: 8 / 3, dt: 0.01 } as const;

/** Avança `s` (mutável) por `steps` passos de Runge–Kutta de 4ª ordem. */
export function advance(s: Float64Array, steps: number, dt: number = LORENZ.dt): void {
  const { sigma: S, rho: R, beta: B } = LORENZ;
  let x = s[0], y = s[1], z = s[2];
  const h2 = dt / 2, h6 = dt / 6;
  for (let i = 0; i < steps; i++) {
    const k1x = S * (y - x), k1y = x * (R - z) - y, k1z = x * y - B * z;
    let ax = x + h2 * k1x, ay = y + h2 * k1y, az = z + h2 * k1z;
    const k2x = S * (ay - ax), k2y = ax * (R - az) - ay, k2z = ax * ay - B * az;
    ax = x + h2 * k2x; ay = y + h2 * k2y; az = z + h2 * k2z;
    const k3x = S * (ay - ax), k3y = ax * (R - az) - ay, k3z = ax * ay - B * az;
    ax = x + dt * k3x; ay = y + dt * k3y; az = z + dt * k3z;
    const k4x = S * (ay - ax), k4y = ax * (R - az) - ay, k4z = ax * ay - B * az;
    x += h6 * (k1x + 2 * k2x + 2 * k3x + k4x);
    y += h6 * (k1y + 2 * k2y + 2 * k3y + k4y);
    z += h6 * (k1z + 2 * k2z + 2 * k3z + k4z);
  }
  s[0] = x; s[1] = y; s[2] = z;
}

export function evolve(state: Vec3, steps: number, dt: number = LORENZ.dt): Vec3 {
  const s = Float64Array.from(state);
  advance(s, steps, dt);
  return [s[0], s[1], s[2]];
}

function distance(a: Float64Array, b: Float64Array): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export interface DivergencePoint {
  t: number;
  /** log10 da distância entre a trajetória de referência e a perturbada. */
  log10Distance: number;
}

/** Curva de divergência entre duas trajetórias separadas inicialmente por ε. */
export function divergenceCurve(state: Vec3, epsilon: number, totalTime = 40, sampleEvery = 0.5): DivergencePoint[] {
  const a = Float64Array.from(state);
  const b = Float64Array.from([state[0] + epsilon, state[1], state[2]]);
  const stepsPerSample = Math.round(sampleEvery / LORENZ.dt);
  const out: DivergencePoint[] = [{ t: 0, log10Distance: Math.log10(Math.max(distance(a, b), 1e-300)) }];
  for (let t = sampleEvery; t <= totalTime + 1e-9; t += sampleEvery) {
    advance(a, stepsPerSample);
    advance(b, stepsPerSample);
    out.push({ t: Math.round(t * 100) / 100, log10Distance: Math.log10(Math.max(distance(a, b), 1e-300)) });
  }
  return out;
}

/** Maior expoente de Lyapunov pelo método de Benettin (renormalização). */
export function lyapunovExponent(state: Vec3, totalTime = 400): number {
  const d0 = 1e-8;
  const a = Float64Array.from(state);
  const b = Float64Array.from([state[0] + d0, state[1], state[2]]);
  const block = 50; // 0,5 unidade de tempo
  const blocks = Math.round(totalTime / (block * LORENZ.dt));
  let sum = 0;
  for (let i = 0; i < blocks; i++) {
    advance(a, block);
    advance(b, block);
    const d = distance(a, b);
    sum += Math.log(d / d0);
    const k = d0 / d;
    b[0] = a[0] + (b[0] - a[0]) * k;
    b[1] = a[1] + (b[1] - a[1]) * k;
    b[2] = a[2] + (b[2] - a[2]) * k;
  }
  return sum / (blocks * block * LORENZ.dt);
}

/**
 * Horizonte de previsibilidade: tempo até um erro inicial ε atingir a
 * tolerância Δ, t* = ln(Δ/ε)/λ. Com ε = 0 o horizonte é ilimitado — a
 * hipótese (ficcional) da Reconstrução Causal.
 */
export function predictabilityHorizon(epsilon: number, lambda: number, tolerance = 1): number {
  if (epsilon <= 0) return Infinity;
  if (epsilon >= tolerance) return 0;
  return Math.log(tolerance / epsilon) / lambda;
}

export interface SensitivityReport {
  lambda: number;
  epsilon: number;
  horizon: number;
  curve: DivergencePoint[];
}

export function sensitivityReport(state: Vec3, epsilon: number): SensitivityReport {
  const lambda = lyapunovExponent(state);
  return { lambda, epsilon, horizon: predictabilityHorizon(epsilon, lambda), curve: divergenceCurve(state, epsilon) };
}
