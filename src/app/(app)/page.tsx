import { formatBig } from "@/core/math/combinatorics";
import { formatNumber, listModalities } from "@/core/modalities";
import { modalityMath } from "@/core/simulation";
import { requireUser } from "@/server/auth";
import { Home, type ModalityCard } from "./Home";

export default async function InicioPage() {
  const user = await requireUser();
  const modalities: ModalityCard[] = listModalities().map((m) => ({
    id: m.id,
    name: m.name,
    rule: m.pools.map((p, i) => `${p.pick} ${i === 0 ? "números" : p.label.toLowerCase()} de ${formatNumber(p, p.min)} a ${p.max}`).join(" + "),
    oneIn: formatBig(modalityMath(m).oneIn),
  }));
  return <Home firstName={user.name.split(" ")[0]} modalities={modalities} cinematic={user.play_sequence} />;
}
