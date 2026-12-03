import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { demoReport, isAdmin, trackingReport, type TrackingReport } from "@/server/tracking";

export const metadata = { title: "Painel da campanha" };

const int = (n: number) => n.toLocaleString("pt-BR");
const pct = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "—");

/** Barra horizontal com o valor escrito ao lado: uma só cor, comprimento proporcional. */
function Bar({ label, value, max, note }: { label: string; value: number; max: number; note?: string }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2">
      <span className="truncate">{label}</span>
      <span className="num text-right text-sm"><span className="text-ivory">{int(value)}</span>{note && <span className="ml-2 text-mute">{note}</span>}</span>
      <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <span className="block h-full rounded-full bg-gold" style={{ width: `${max > 0 ? Math.max(value > 0 ? 1.5 : 0, (value / max) * 100) : 0}%` }} />
      </span>
    </li>
  );
}

function Report({ r }: { r: TrackingReport }) {
  const top = r.funnel[0].visitors;
  const plays = r.funnel[1].visitors;
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {[
          ["Visitantes", int(r.visitors)],
          ["Deram play", pct(plays, top)],
          ["Assistiram até o fim", pct(r.quartiles[3], plays)],
          ["Chegaram à confirmação", pct(r.funnel[4].visitors, top)],
        ].map(([k, v]) => (
          <div key={k}><dt className="text-sm text-mute">{k}</dt><dd className="mt-0.5 text-3xl font-light tabular-nums">{v}</dd></div>
        ))}
      </dl>

      <section aria-labelledby="funil">
        <h2 id="funil" className="mb-2 text-xl">Jornada</h2>
        <ol>{r.funnel.map((s) => <Bar key={s.key} label={s.label} value={s.visitors} max={top} note={pct(s.visitors, top)} />)}</ol>
      </section>

      <section aria-labelledby="vsl">
        <h2 id="vsl" className="mb-1 text-xl">Retenção da VSL</h2>
        <p className="mb-2 text-sm text-mute">Visitantes que chegaram a cada ato, sobre quem deu play.</p>
        <ol>
          {["I · O impossível", "II · O poder do acaso", "III · A descoberta", "IV · O nascimento", "V · A experiência", "VI · A democratização", "VII · A escolha"].map((name, i) => (
            <Bar key={name} label={`Ato ${name}`} value={r.acts[i]} max={Math.max(plays, r.acts[0])} note={pct(r.acts[i], plays)} />
          ))}
        </ol>
      </section>

      <div className="grid gap-10 sm:grid-cols-2">
        <section aria-labelledby="escolha">
          <h2 id="escolha" className="mb-2 text-xl">A escolha</h2>
          <ul>
            <Bar label="Explorar (vermelha)" value={r.choices.explorar} max={Math.max(r.choices.explorar, r.choices.voltar)} />
            <Bar label="Voltar (azul)" value={r.choices.voltar} max={Math.max(r.choices.explorar, r.choices.voltar)} />
          </ul>
        </section>
        <section aria-labelledby="aparelho">
          <h2 id="aparelho" className="mb-2 text-xl">Aparelho</h2>
          <ul>
            <Bar label="Celular" value={r.devices.celular} max={Math.max(r.devices.celular, r.devices.desktop)} />
            <Bar label="Computador" value={r.devices.desktop} max={Math.max(r.devices.celular, r.devices.desktop)} />
          </ul>
        </section>
      </div>

      <section aria-labelledby="origem">
        <h2 id="origem" className="mb-2 text-xl">Origem das visitas</h2>
        {r.sources.length === 0 ? <p className="text-mute">Nenhuma visita registrada no período.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-[0.95rem]">
              <thead className="text-sm text-mute">
                <tr><th className="py-1 font-normal">Origem</th><th className="font-normal">Campanha</th><th className="text-right font-normal">Visitantes</th><th className="text-right font-normal">Play</th><th className="text-right font-normal">Confirmação</th></tr>
              </thead>
              <tbody>
                {r.sources.map((s) => (
                  <tr key={`${s.source}|${s.campaign}`} className="border-t border-line">
                    <td className="py-2">{s.source}</td><td className="text-mute">{s.campaign || "—"}</td>
                    <td className="num text-right">{int(s.visitors)}</td>
                    <td className="num text-right">{pct(s.plays, s.visitors)}</td>
                    <td className="num text-right">{pct(s.confirmed, s.visitors)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="dias">
        <h2 id="dias" className="mb-2 text-xl">Visitantes por dia</h2>
        {r.daily.length === 0 ? <p className="text-mute">Nenhuma visita registrada no período.</p> : (
          <ol>{r.daily.map((d) => <Bar key={d.day} label={d.day.split("-").reverse().slice(0, 2).join("/")} value={d.visitors} max={Math.max(...r.daily.map((x) => x.visitors))} />)}</ol>
        )}
      </section>
    </>
  );
}

export default async function PainelPage({ searchParams }: { searchParams: Promise<{ dias?: string; demo?: string; gravacao?: string }> }) {
  const user = await requireUser();
  const db = await getDb();
  if (!(await isAdmin(db, user))) notFound();
  const sp = await searchParams;
  const days = [7, 30, 90].includes(Number(sp.dias)) ? Number(sp.dias) : 30;
  const demo = sp.demo === "1";
  const report = demo ? demoReport(days) : await trackingReport(db, days);
  const q = (d: number) => `/painel?dias=${d}${demo ? "&demo=1" : ""}${sp.gravacao === "1" ? "&gravacao=1" : ""}`;
  return (
    <div className="space-y-10">
      <header>
        <Link href="/conta" className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Minha conta</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-light">Painel da campanha</h1>
          {sp.gravacao !== "1" && (
            <span className="flex gap-2">
              <Link href="/painel/sorteios" className="btn btn-secondary min-h-11 text-sm">Sorteios</Link>
              <Link href="/?editar=1" className="btn btn-secondary min-h-11 text-sm">Editar página</Link>
            </span>
          )}
        </div>
        <p className="mt-2 text-mute">
          {demo
            ? sp.gravacao === "1" ? `Últimos ${days} dias.` : `Dados de demonstração, para uso em cena. Últimos ${days} dias.`
            : `Visitantes que aceitaram o aviso de cookies, nos últimos ${days} dias. Contagem por visitante, não por clique.`}
        </p>
        <nav aria-label="Período" className="mt-4 flex gap-2">
          {[7, 30, 90].map((d) => (
            <Link key={d} href={q(d)} aria-current={d === days ? "page" : undefined}
              className={`flex min-h-11 items-center whitespace-nowrap rounded-xl border px-3 transition-colors ${d === days ? "border-gold text-ivory" : "border-line text-mute hover:text-ivory"}`}>{d} dias</Link>
          ))}
          <Link href={demo ? `/painel?dias=${days}` : `/painel?dias=${days}&demo=1`}
            className="ml-auto flex min-h-11 items-center px-1 text-right text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">{demo ? "Ver dados reais" : "Ver demonstração"}</Link>
        </nav>
      </header>
      <Report r={report} />
    </div>
  );
}
