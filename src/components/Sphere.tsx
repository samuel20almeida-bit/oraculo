/* eslint-disable @next/next/no-img-element */
/**
 * O Núcleo Laplace: a esfera negra com luz dourada de recorte.
 *
 * Uma única esfera em todo o universo: a base é o render oficial do kit
 * (public/arte/esfera.webp) e a versão aberta em camadas é o segundo
 * render (esfera-aberta.webp). Por cima, uma camada vetorial acrescenta o
 * que reage aos estágios: faixa de luz, órbitas, anel e clarão.
 *
 * `stage` (1–6) faz a esfera reagir à Sequência Laplace; sem ele, repousa.
 *   1 LAPLACE · faixa de luz    2 CHRONOS · órbitas    3 HORIZON · começa a abrir
 *   4 VERITAS · anel            5 conclusão · aberta   6 revelação
 */
const PARTICLES = [
  [58, 96, 1.4, 8, -10, 0], [342, 84, 1.1, -9, 7, 1.2], [36, 214, 1.2, 10, 6, 2.1], [366, 232, 1.5, -7, -9, 0.6],
  [96, 318, 1.1, 6, -8, 3.0], [312, 326, 1.3, -8, -6, 1.7], [140, 44, 1.0, 5, 9, 2.6], [262, 38, 1.2, -6, 8, 0.9],
  [20, 150, 0.9, 9, 4, 3.6], [384, 150, 1.0, -9, 5, 2.3], [200, 16, 0.9, 4, 8, 1.4],
] as const;

// Posição do disco dentro do render (medida no arquivo): centro e raio na escala 0–400.
const C = { x: 200, y: 193, r: 125 };

export function Sphere({ className = "", stage, orbit = true }: { className?: string; stage?: number; /** Órbita principal com os dois pontos. */ orbit?: boolean }) {
  return (
    <div className={`sphere relative aspect-square ${className}`} data-stage={stage} aria-hidden="true">
      <div className="sphere-all absolute inset-0">
        <img src="/arte/esfera.webp" alt="" className="sphere-intact absolute inset-0 h-full w-full" />
        <img src="/arte/esfera-aberta.webp" alt="" className="sphere-open absolute inset-0 h-full w-full" />
        <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <linearGradient id="sp-scanlight" x1="0" x2="1">
              <stop offset="0" stopColor="#d9bc75" stopOpacity="0" />
              <stop offset=".5" stopColor="#ffe9c2" stopOpacity=".45" />
              <stop offset="1" stopColor="#d9bc75" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="sp-rimglow" cx="78%" cy="26%" r="55%">
              <stop offset="0" stopColor="#ffe2ae" stopOpacity=".5" />
              <stop offset="1" stopColor="#d9bc75" stopOpacity="0" />
            </radialGradient>
            <filter id="sp-glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="4" /></filter>
            <clipPath id="sp-disc"><circle cx={C.x} cy={C.y} r={C.r} /></clipPath>
            <clipPath id="sp-front"><rect x="0" y={C.y} width="400" height="220" /></clipPath>
            <clipPath id="sp-back"><rect x="0" y="-20" width="400" height={C.y + 20} /></clipPath>
            <mask id="sp-behind"><rect x="-50" y="-50" width="500" height="500" fill="#fff" /><circle cx={C.x} cy={C.y} r={C.r} fill="#000" /></mask>
          </defs>

          <g className="sphere-particles">
            {PARTICLES.map(([x, y, r, dx, dy, delay], i) => (
              <circle key={i} className="sphere-particle" cx={x} cy={y} r={r} fill="#d9bc75"
                style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${delay}s` } as React.CSSProperties} />
            ))}
          </g>

          {/* luz de recorte que respira (repouso) e cresce a cada estágio */}
          <circle className="sphere-light" cx={C.x} cy={C.y} r={C.r + 14} fill="url(#sp-rimglow)" mask="url(#sp-behind)" />

          {/* I · faixa de luz percorrendo o disco */}
          <g className="sphere-scan" clipPath="url(#sp-disc)"><rect x="170" y="50" width="60" height="290" fill="url(#sp-scanlight)" /></g>

          {/* II · órbitas adicionais: o espaço de possibilidades */}
          <g className="sphere-orbit-extra" style={{ "--spin": "12s" } as React.CSSProperties}><g>
            <ellipse cx={C.x} cy={C.y} rx="186" ry="44" fill="none" stroke="#d9bc75" strokeOpacity=".32" strokeWidth="1" transform={`rotate(34 ${C.x} ${C.y})`} />
            <circle cx={C.x + 186} cy={C.y} r="2.6" fill="#d9bc75" transform={`rotate(34 ${C.x} ${C.y})`} />
          </g></g>
          <g className="sphere-orbit-extra" style={{ "--spin": "16s" } as React.CSSProperties}><g style={{ animationDirection: "reverse" }}>
            <ellipse cx={C.x} cy={C.y} rx="166" ry="150" fill="none" stroke="#d9bc75" strokeOpacity=".2" strokeWidth="1" strokeDasharray="2 7" />
            <circle cx={C.x - 166} cy={C.y} r="2.2" fill="#d9bc75" />
          </g></g>

          {/* órbita principal: passa por trás e pela frente da esfera */}
          {orbit && (
            <g className="sphere-orbit"><g>
              <g transform={`rotate(-18 ${C.x} ${C.y})`}>
                <g clipPath="url(#sp-back)" mask="url(#sp-behind)">
                  <ellipse cx={C.x} cy={C.y} rx="178" ry="60" fill="none" stroke="#d9bc75" strokeOpacity=".4" strokeWidth="1.1" />
                </g>
                <g clipPath="url(#sp-front)">
                  <ellipse cx={C.x} cy={C.y} rx="178" ry="60" fill="none" stroke="#d9bc75" strokeOpacity=".7" strokeWidth="1.1" />
                </g>
                <circle cx={C.x + 130} cy={C.y - 41} r="7" fill="#f0444c" filter="url(#sp-glow)" opacity=".8" />
                <circle cx={C.x + 130} cy={C.y - 41} r="3.4" fill="#f0444c" />
                <circle cx={C.x - 138} cy={C.y + 38} r="7" fill="#2594ef" filter="url(#sp-glow)" opacity=".8" />
                <circle cx={C.x - 138} cy={C.y + 38} r="3.4" fill="#2594ef" />
              </g>
            </g></g>
          )}

          {/* IV · anel de conferência */}
          <circle className="sphere-ring" cx={C.x} cy={C.y} r={C.r + 24} fill="none" stroke="#d9bc75" strokeWidth="1.5" />
        </svg>
      </div>
      {/* 6 · clarão da revelação */}
      <div className="sphere-flare absolute left-1/2 top-[48%] h-[34%] w-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f4e3bd] blur-xl" />
    </div>
  );
}
