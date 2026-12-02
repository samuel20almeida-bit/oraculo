import { formatNumber, type Game, type Modality } from "@/core/modalities";

interface Props {
  modality: Modality;
  game: Game;
  /** Números sorteados por pool, para destacar acertos após a apuração. */
  drawn?: Game;
  animateFrom?: number;
  animate?: boolean;
}

/** Exibe as dezenas de um jogo como anéis orbitais finos. */
export function Dezenas({ modality, game, drawn, animate, animateFrom = 0 }: Props) {
  let k = 0;
  return (
    <div className="space-y-3">
      {modality.pools.map((p, i) => {
        const compact = p.pick > 20;
        const hitSet = drawn ? new Set(drawn[i]) : null;
        return (
          <div key={p.id}>
            {i > 0 && <p className="mb-1.5 text-sm text-mute">{p.label}</p>}
            <ul className={`flex flex-wrap ${compact ? "gap-1.5" : "gap-2"}`} aria-label={p.label}>
              {game[i].map((n) => {
                const hit = hitSet?.has(n);
                const delay = animateFrom + k++ * (compact ? 18 : 70);
                const text = p.valueLabels?.[n] ?? formatNumber(p, n);
                return (
                  <li
                    key={n}
                    style={animate ? { animationDelay: `${delay}ms` } : undefined}
                    className={`num flex items-center justify-center rounded-full border ${animate ? "dezena-in" : ""} ${
                      p.valueLabels ? "h-11 px-4 text-base" : compact ? "h-9 w-9 text-sm" : "h-12 w-12 text-xl font-light"
                    } ${hit ? "border-gold bg-gold font-medium text-obsidian" : i === 0 ? "border-gold/60 text-ivory" : "border-line text-gold"}`}
                  >
                    {text}
                    {hit && <span className="sr-only"> (acerto)</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
