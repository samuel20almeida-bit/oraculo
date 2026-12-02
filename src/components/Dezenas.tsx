import { formatNumber, type Game, type Modality } from "@/core/modalities";

interface Props {
  modality: Modality;
  game: Game;
  /** Números sorteados por pool, para destacar acertos após a apuração. */
  drawn?: Game;
  animateFrom?: number;
  animate?: boolean;
}

/** Exibe as dezenas de um jogo como placas em grafite com luz champanhe. */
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
            <ul className="flex flex-wrap justify-center gap-1.5" aria-label={p.label}>
              {game[i].map((n) => {
                const hit = hitSet?.has(n);
                const delay = animateFrom + k++ * (compact ? 18 : 70);
                const text = p.valueLabels?.[n] ?? formatNumber(p, n);
                return (
                  <li
                    key={n}
                    style={animate ? { animationDelay: `${delay}ms` } : undefined}
                    className={`dezena ${animate ? "dezena-in" : ""} ${hit ? "dezena-hit" : i === 0 ? "text-ivory" : "text-gold"} ${
                      p.valueLabels ? "h-12 px-4 font-sans text-base" : compact ? "h-9 w-9 text-sm" : "h-12 w-11 text-xl"
                    }`}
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
