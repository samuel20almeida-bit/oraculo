import { ENV_COPY, decimal } from "@/lib/format";
import type { PerformanceSummary } from "@/server/services";

const VERDICT: Record<string, string> = {
  "sem-dados": "Nenhum concurso apurado ainda.",
  "compativel-com-o-acaso": "Resultado compatível com o acaso puro.",
  "acima-do-acaso": "Acima do acaso.",
  "abaixo-do-acaso": "Abaixo do acaso.",
};

/** Desempenho observado × referência de acaso, sem esconder resultado desfavorável. */
export function PerformanceCard({ s }: { s: PerformanceSummary }) {
  const a = s.aggregate;
  const fictional = s.environment === "ficcional";
  return (
    <section className="panel">
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${fictional ? "bg-rubro" : "bg-azul"}`} aria-hidden="true" />
        <h3 className="text-lg">{ENV_COPY[s.environment].name}</h3>
      </div>
      {a.verdict === "sem-dados" ? (
        <p className="mt-3 text-mute">
          {s.records === 0 ? "Nenhuma combinação registrada." : `${s.records} registro(s) aguardando o sorteio.`}
        </p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <dt className="text-sm text-mute">Acertos por jogo</dt>
              <dd className="num text-3xl font-light">{decimal(a.meanHits)}</dd>
            </div>
            <div>
              <dt className="text-sm text-mute">Esperado pelo acaso</dt>
              <dd className="num text-3xl font-light text-mute">{decimal(a.chanceMeanHits)}</dd>
            </div>
          </dl>
          <p className="mt-3">{VERDICT[a.verdict]}</p>
          <p className="mt-1 text-sm text-mute">
            {s.scoredGames} jogo(s) apurado(s), z = {decimal(a.z)}
            {s.bestHits ? `, melhor jogo com ${s.bestHits.hits} de ${s.bestHits.max}` : ""}.
            {fictional && a.verdict === "acima-do-acaso" ? " Vale só dentro do simulador, cujo estado inicial é conhecido." : ""}
            {!fictional && a.verdict !== "compativel-com-o-acaso" ? " Um desvio isolado não demonstra capacidade preditiva; ele precisa se repetir em concursos futuros." : ""}
          </p>
        </>
      )}
    </section>
  );
}
