/**
 * A esfera é o coração da experiência (Brand Kit 2.0, direção de arte):
 * matéria escura, luz de recorte champanhe, uma órbita e os dois pontos.
 * Com `data-stage` no elemento pai (0–3) ela executa a Sequência Laplace:
 * núcleo intacto → órbitas → abertura em camadas → revelação.
 */
export function Sphere({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="sp-body" cx="38%" cy="36%" r="75%">
          <stop offset="0" stopColor="#2a2622" />
          <stop offset=".45" stopColor="#12100e" />
          <stop offset="1" stopColor="#050505" />
        </radialGradient>
        <radialGradient id="sp-halo" cx="50%" cy="50%" r="50%">
          <stop offset=".55" stopColor="#d9bc75" stopOpacity="0" />
          <stop offset=".8" stopColor="#f0c98a" stopOpacity=".55" />
          <stop offset="1" stopColor="#d9bc75" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sp-rim" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9c2" />
          <stop offset=".35" stopColor="#d9bc75" stopOpacity=".7" />
          <stop offset=".7" stopColor="#d9bc75" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="sp-shell" cx="70%" cy="50%" r="70%">
          <stop offset="0" stopColor="#fff1d6" stopOpacity=".95" />
          <stop offset=".5" stopColor="#d9bc75" stopOpacity=".55" />
          <stop offset="1" stopColor="#3a2f1c" stopOpacity=".85" />
        </radialGradient>
        <radialGradient id="sp-floor" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#d9bc75" stopOpacity=".38" />
          <stop offset="1" stopColor="#d9bc75" stopOpacity="0" />
        </radialGradient>
        <filter id="sp-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" /></filter>
        <filter id="sp-glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="4" /></filter>
        <clipPath id="sp-front"><rect x="0" y="200" width="400" height="200" /></clipPath>
        <clipPath id="sp-back"><rect x="0" y="0" width="400" height="200" /></clipPath>
      </defs>

      <ellipse cx="200" cy="336" rx="150" ry="20" fill="url(#sp-floor)" />

      {/* metade de trás da órbita */}
      <g className="sphere-orbit"><g>
        <g transform="rotate(-18 200 200)" clipPath="url(#sp-back)">
          <ellipse cx="200" cy="200" rx="178" ry="62" fill="none" stroke="#d9bc75" strokeOpacity=".4" strokeWidth="1.2" />
        </g>
      </g></g>

      {/* camadas internas, reveladas na convergência */}
      <circle className="sphere-shell" cx="200" cy="200" r="96" fill="url(#sp-shell)" style={{ "--open": "30px" } as React.CSSProperties} />
      <circle className="sphere-shell" cx="200" cy="200" r="64" fill="url(#sp-shell)" style={{ "--open": "62px" } as React.CSSProperties} />
      <circle className="sphere-shell" cx="200" cy="200" r="36" fill="#fff1d6" style={{ "--open": "88px" } as React.CSSProperties} />

      <g className="sphere-body">
        <circle className="sphere-rim" cx="212" cy="190" r="150" fill="url(#sp-halo)" filter="url(#sp-blur)" />
        <circle cx="200" cy="200" r="128" fill="url(#sp-body)" />
        <circle className="sphere-rim" cx="200" cy="200" r="127" fill="none" stroke="url(#sp-rim)" strokeWidth="2.5" />
      </g>

      {/* metade da frente da órbita, com os dois caminhos */}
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

      <circle className="sphere-flare" cx="200" cy="200" r="60" fill="#f4e3bd" />
    </svg>
  );
}
