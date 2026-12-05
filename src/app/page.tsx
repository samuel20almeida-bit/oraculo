import { AppShell } from "@/components/AppShell";
import { Home, type HomeAlert, type ModalityCard } from "@/components/Home";
import { EditProvider, EditShortcut } from "@/components/landing/Edit";
import { Landing } from "@/components/landing/Landing";
import { formatBig } from "@/core/math/combinatorics";
import { formatNumber, listModalities } from "@/core/modalities";
import { modalityMath } from "@/core/simulation";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
import { billingEnabled } from "@/server/billing";
import { openBets } from "@/server/bets";
import { ASSET_DEFAULTS, assetUrls } from "@/server/assets";
import { withRealSale } from "@/content/pagina";
import { getPageContent } from "@/server/content";
import { getDb } from "@/server/db";
import { tourSteps } from "@/server/tour";
import { isAdmin } from "@/server/tracking";

export const dynamic = "force-dynamic";

type Search = Promise<{ gravacao?: string; cena?: string; ato?: string; recurso?: string; pagina?: string; editar?: string; tutorial?: string }>;

/**
 * Raiz do site. Visitante: a página da campanha (o caminho do personagem até
 * o aplicativo). Usuário com sessão: o início do aplicativo.
 * `?pagina=1` mostra a página da campanha mesmo com sessão aberta.
 */
export default async function RootPage({ searchParams }: { searchParams: Search }) {
  const [user, sp] = await Promise.all([currentUser(), searchParams]);
  if (!user || sp.pagina === "1" || sp.gravacao === "1" || sp.editar === "1") {
    const act = Number(sp.ato);
    const db = await getDb();
    const stored = await getPageContent(db);
    // O endereço do vídeo vem do editor; a variável de ambiente serve de reserva.
    const base = stored.vslUrl ? stored : { ...stored, vslUrl: process.env.NEXT_PUBLIC_VSL_URL ?? "" };
    // Com a venda ligada, o que a página diz sobre preço e cobrança precisa ser o que acontece de fato.
    const content = billingEnabled() && sp.gravacao !== "1" ? withRealSale(base) : base;
    const urls = await assetUrls(db);
    const images = {
      capaVsl: urls["capa-vsl"], projeto: urls.projeto,
      custom: { capaVsl: urls["capa-vsl"] !== ASSET_DEFAULTS["capa-vsl"], projeto: urls.projeto !== ASSET_DEFAULTS.projeto },
    };
    const admin = user ? await isAdmin(db, user) : false;
    const recording = sp.gravacao === "1";
    const paid = billingEnabled() && !recording;
    const props = { paid, recording, scene: sp.cena, act: Number.isInteger(act) && act >= 1 && act <= 7 ? act : undefined, feature: sp.recurso, images };
    // Edição direto na página: só para quem administra o site.
    if (admin && sp.editar === "1") {
      return <EditProvider initial={stored}><Landing {...props} recording={false} editing content={stored} /></EditProvider>;
    }
    return (
      <>
        <Landing {...props} content={content} />
        {admin && !recording && <EditShortcut />}
      </>
    );
  }
  if (user.access_status === "expirado") redirect("/acesso?encerrado=1");
  const modalities: ModalityCard[] = listModalities().map((m) => ({
    id: m.id,
    name: m.name,
    rule: m.pools.map((p, i) => `${p.pick} ${i === 0 ? "números" : p.label.toLowerCase()} de ${formatNumber(p, p.min)} a ${p.max}`).join(" + "),
    oneIn: formatBig(modalityMath(m).oneIn),
  }));
  const db = await getDb();
  const open = await openBets(db, user.id);
  const steps = await tourSteps(db, user);
  const claim = open.filter((b) => b.status === "resgatar");
  const alert: HomeAlert | null = open.length === 0 ? null : {
    claim: claim.length, check: open.length - claim.length,
    daysLeft: (claim.length ? claim : open).reduce<number | null>((min, b) => (b.daysLeft === null ? min : min === null ? b.daysLeft : Math.min(min, b.daysLeft)), null),
  };
  return (
    <AppShell reduceMotion={user.reduce_motion}>
      <Home firstName={user.name.split(" ")[0]} modalities={modalities} cinematic={user.play_sequence} alert={alert} steps={steps} replayWelcome={sp.tutorial === "1"} />
    </AppShell>
  );
}
