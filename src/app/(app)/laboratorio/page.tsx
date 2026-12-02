import { listModalities } from "@/core/modalities";
import { dateTime } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { modelVersions } from "@/server/services";
import { Lab } from "./Lab";

export const metadata = { title: "Laboratório" };

const STATUS = { campeao: "Em uso", desafiante: "Em teste", aposentado: "Aposentado" };

export default async function LaboratorioPage() {
  await requireUser();
  const versions = await modelVersions(await getDb());
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-light">Laboratório estatístico</h1>
        <p className="mt-2 text-mute">
          Experimentos reproduzíveis: a mesma semente produz o mesmo resultado. Aqui se mede o que o determinismo
          permite prever, e o que o acaso não permite.
        </p>
      </header>
      <Lab modalities={listModalities().map((m) => ({ id: m.id, name: m.name }))} />
      <section aria-labelledby="versoes">
        <h2 id="versoes" className="mb-1 text-xl">Versões de modelos</h2>
        <p className="mb-3 text-sm text-mute">Um modelo em teste só substitui o que está em uso com vantagem replicada em resultados oficiais.</p>
        <ul className="space-y-2">
          {versions.map((v) => (
            <li key={v.id} className="panel">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-lg">{v.name}</span>
                <span className={`text-sm ${v.status === "campeao" ? "text-gold" : "text-mute"}`}>
                  {STATUS[v.status]} no {v.environment === "real" ? "mundo real" : "universo Laplace"}
                </span>
              </div>
              <p className="mt-1 text-sm leading-snug text-mute">{v.description}</p>
              <p className="hash mt-2">{v.id}, {v.evaluations} avaliação(ões){v.last_run_at ? `, última em ${dateTime(v.last_run_at)}` : ""}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
