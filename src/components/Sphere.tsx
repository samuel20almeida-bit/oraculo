/**
 * A esfera negra, iluminada por uma luz dourada de recorte, é o centro
 * da experiência. `stage` (1–6) faz a esfera reagir a cada estado da
 * Sequência Laplace; sem `stage`, ela repousa.
 *   1 LAPLACE · faixa de luz    2 CHRONOS · órbitas    3 HORIZON · camadas
 *   4 VERITAS · anel            5 conclusão · abertura 6 revelação
 */
const PARTICLES = [
  [58, 96, 1.4, 8, -10, 0], [342, 84, 1.1, -9, 7, 1.2], [36, 214, 1.2, 10, 6, 2.1], [366, 232, 1.5, -7, -9, 0.6],
  [96, 318, 1.1, 6, -8, 3.0], [312, 326, 1.3, -8, -6, 1.7], [140, 44, 1.0, 5, 9, 2.6], [262, 38, 1.2, -6, 8, 0.9],
  [20, 150, 0.9, 9, 4, 3.6], [384, 150, 1.0, -9, 5, 2.3], [200, 16, 0.9, 4, 8, 1.4], [200, 372, 1.0, -5, -7, 3.3],
] as const;

export function Sphere({ className = "", stage }: { className?: string; stage?: number }) {
  return (
    <svg viewBox="0 0 400 400" className={`sphere ${className}`} data-stage={stage} aria-hidden="true">
      <defs>
        <radialGradient id="sp-body" cx="36%" cy="34%" r="78%">
          <stop offset="0" stopColor="#2c2823" />
          <stop offset=".4" stopColor="#131110" />
          <stop offset="1" stopColor="#050505" />
        </radialGradient>
        <radialGradient id="sp-spec" cx="34%" cy="30%" r="34%">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".1" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sp-halo" cx="50%" cy="50%" r="50%">
          <stop offset=".55" stopColor="#d9bc75" stopOpacity="0" />
          <stop offset=".8" stopColor="#f0c98a" stopOpacity=".6" />
          <stop offset="1" stopColor="#d9bc75" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sp-rim" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9c2" />
          <stop offset=".35" stopColor="#d9bc75" stopOpacity=".7" />
          <stop offset=".7" stopColor="#d9bc75" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="sp-shell" cx="72%" cy="50%" r="72%">
          <stop offset="0" stopColor="#fff1d6" stopOpacity=".95" />
          <stop offset=".5" stopColor="#d9bc75" stopOpacity=".55" />
          <stop offset="1" stopColor="#3a2f1c" stopOpacity=".9" />
        </radialGradient>
        <radialGradient id="sp-floor" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#d9bc75" stopOpacity=".36" />
          <stop offset="1" stopColor="#d9bc75" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sp-scanlight" x1="0" x2="1">
          <stop offset="0" stopColor="#d9bc75" stopOpacity="0" />
          <stop offset=".5" stopColor="#ffe9c2" stopOpacity=".5" />
          <stop offset="1" stopColor="#d9bc75" stopOpacity="0" />
        </linearGradient>
        <filter id="sp-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" /></filter>
        <filter id="sp-glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="4" /></filter>
        <clipPath id="sp-front"><rect x="0" y="200" width="400" height="200" /></clipPath>
        <clipPath id="sp-back"><rect x="0" y="0" width="400" height="200" /></clipPath>
        <clipPath id="sp-disc"><circle cx="200" cy="200" r="128" /></clipPath>
      </defs>

      <g className="sphere-particles">
        {PARTICLES.map(([x, y, r, dx, dy, delay], i) => (
          <circle key={i} className="sphere-particle" cx={x} cy={y} r={r} fill="#d9bc75"
            style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${delay}s` } as React.CSSProperties} />
        ))}
      </g>

      <g className="sphere-all">
        <ellipse cx="200" cy="338" rx="150" ry="20" fill="url(#sp-floor)" />

        {/* órbitas adicionais: o espaço de possibilidades */}
        <g className="sphere-orbit-extra" style={{ "--spin": "12s" } as React.CSSProperties}><g>
          <ellipse cx="200" cy="200" rx="186" ry="44" fill="none" stroke="#d9bc75" strokeOpacity=".3" strokeWidth="1" transform="rotate(34 200 200)" />
          <circle cx="386" cy="200" r="2.6" fill="#d9bc75" transform="rotate(34 200 200)" />
        </g></g>
        <g className="sphere-orbit-extra" style={{ "--spin": "16s" } as React.CSSProperties}><g style={{ animationDirection: "reverse" }}>
          <ellipse cx="200" cy="200" rx="166" ry="150" fill="none" stroke="#d9bc75" strokeOpacity=".2" strokeWidth="1" strokeDasharray="2 7" />
          <circle cx="34" cy="200" r="2.2" fill="#d9bc75" />
        </g></g>

        {/* metade de trás da órbita principal */}
        <g className="sphere-orbit"><g>
          <g transform="rotate(-18 200 200)" clipPath="url(#sp-back)">
            <ellipse cx="200" cy="200" rx="178" ry="62" fill="none" stroke="#d9bc75" strokeOpacity=".4" strokeWidth="1.2" />
          </g>
        </g></g>

        {/* camadas internas */}
        <circle className="sphere-shell" cx="200" cy="200" r="98" fill="url(#sp-shell)" style={{ "--open": "32px" } as React.CSSProperties} />
        <circle className="sphere-shell" cx="200" cy="200" r="66" fill="url(#sp-shell)" style={{ "--open": "66px" } as React.CSSProperties} />
        <circle className="sphere-shell" cx="200" cy="200" r="38" fill="#fff1d6" style={{ "--open": "94px" } as React.CSSProperties} />

        <g className="sphere-body">
          <circle className="sphere-halo" cx="212" cy="190" r="150" fill="url(#sp-halo)" filter="url(#sp-blur)" />
          <circle cx="200" cy="200" r="128" fill="url(#sp-body)" />
          <circle cx="200" cy="200" r="128" fill="url(#sp-spec)" />
          <g className="sphere-scan" clipPath="url(#sp-disc)"><rect x="170" y="60" width="60" height="280" fill="url(#sp-scanlight)" /></g>
          <circle className="sphere-rimline" cx="200" cy="200" r="127" fill="none" stroke="url(#sp-rim)" strokeWidth="2.5" />
        </g>

        <circle className="sphere-ring" cx="200" cy="200" r="150" fill="none" stroke="#d9bc75" strokeWidth="1.5" />

        {/* metade da frente da órbita principal, com os dois pontos */}
        <g className="sphere-orbit"><g>
          <g transform="rotate(-18 200 200)">
            <g clipPath="url(#sp-front)">
              <ellipse cx="200" cy="200" rx="178" ry="62" fill="none" stroke="#d9bc75" strokeOpacity=".75" strokeWidth="1.2" />
            </g>
            <circle cx="330" cy="158" r="7" fill="#f0444c" filter="url(#sp-glow)" opacity=".8" />
            <circle cx="330" cy="158" r="3.6" fill="#f0444c" />
            <circle cx="62" cy="239" r="7" fill="#2594ef" filter="url(#sp-glow)" opacity=".8" />
            <circle cx="62" cy="239" r="3.6" fill="#2594ef" />
          </g>
        </g></g>
      </g>

      <circle className="sphere-flare" cx="200" cy="200" r="64" fill="#f4e3bd" />
    </svg>
  );
}
