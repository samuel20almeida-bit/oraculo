import { AppShell } from "@/components/AppShell";
import { Home, type ModalityCard } from "@/components/Home";
import { Landing } from "@/components/landing/Landing";
import { formatBig } from "@/core/math/combinatorics";
import { formatNumber, listModalities } from "@/core/modalities";
import { modalityMath } from "@/core/simulation";
import { currentUser } from "@/server/auth";
import { getPageContent } from "@/server/content";
import { getDb } from "@/server/db";

export const dynamic = "force-dynamic";

type Search = Promise<{ gravacao?: string; cena?: string; ato?: string; recurso?: string; pagina?: string }>;

/**
 * Raiz do site. Visitante: a página da campanha (o caminho do personagem até
 * o aplicativo). Usuário com sessão: o início do aplicativo.
 * `?pagina=1` mostra a página da campanha mesmo com sessão aberta.
 */
export default async function RootPage({ searchParams }: { searchParams: Search }) {
  const [user, sp] = await Promise.all([currentUser(), searchParams]);
  if (!user || sp.pagina === "1" || sp.gravacao === "1") {
    const act = Number(sp.ato);
    const stored = await getPageContent(await getDb());
    // O endereço do vídeo vem do editor; a variável de ambiente serve de reserva.
    const content = stored.vslUrl ? stored : { ...stored, vslUrl: process.env.NEXT_PUBLIC_VSL_URL ?? "" };
    return (
      <Landing
        recording={sp.gravacao === "1"}
        scene={sp.cena}
        act={Number.isInteger(act) && act >= 1 && act <= 7 ? act : undefined}
        feature={sp.recurso}
        content={content}
      />
    );
  }
  const modalities: ModalityCard[] = listModalities().map((m) => ({
    id: m.id,
    name: m.name,
    rule: m.pools.map((p, i) => `${p.pick} ${i === 0 ? "números" : p.label.toLowerCase()} de ${formatNumber(p, p.min)} a ${p.max}`).join(" + "),
    oneIn: formatBig(modalityMath(m).oneIn),
  }));
  return (
    <AppShell reduceMotion={user.reduce_motion}>
      <Home firstName={user.name.split(" ")[0]} modalities={modalities} cinematic={user.play_sequence} />
    </AppShell>
  );
}
