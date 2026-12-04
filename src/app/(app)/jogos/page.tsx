import Link from "next/link";
import { BetForm } from "@/components/bets/BetForm";
import { BetList } from "@/components/bets/BetList";
import { todayIn } from "@/core/bets";
import { parseGameParam } from "@/core/history";
import { hasModality, listModalities } from "@/core/modalities";
import { money } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { listBets } from "@/server/bets";
import { getDb } from "@/server/db";
import { hasHistory, historyRange } from "@/server/draws";
import { getSimulation } from "@/server/services";

export const metadata = { title: "Meus jogos" };

export default async function JogosPage({ searchParams }: { searchParams: Promise<{ de?: string; n?: string; m?: string }> }) {
  const user = await requireUser();
  const db = await getDb();
  const today = todayIn();
  const sp = await searchParams;
  const from = sp.de;
  const typedId = hasHistory(sp.m ?? "") ? (sp.m as string) : "mega-sena";
  const typed = hasHistory(typedId) ? parseGameParam(sp.n, historyRange(typedId)) : null;
  const source = from ? await getSimulation(db, user.id, from) : null;
  const preset = source && hasModality(source.modality_id) ? { modalityId: source.modality_id, game: source.combination }
    : typed ? { modalityId: typedId, game: [typed] } : null;
  const bets = await listBets(db, user.id, { today });
  const month = today.slice(0, 7);
  const sum = (list: typeof bets) => list.reduce((n, b) => n + (b.costCents ?? 0), 0);
  const spent = sum(bets.filter((b) => b.drawDate.startsWith(month)));
  return (
    <div className="space-y-6">
      <header>
        <Link href="/" transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Início</Link>
        <h1 className="mt-2 text-3xl font-light">Meus jogos</h1>
        <p className="mt-2 text-mute">Anote cada jogo que você fez. O ORÁCULO confere todos de uma vez e avisa quando o prazo de resgate estiver perto.</p>
      </header>

      {bets.length > 0 && (
        <dl className="panel grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[0.95rem]">
          <dt className="text-mute">Jogos registrados</dt><dd className="num text-right">{bets.length}</dd>
          <dt className="text-mute">Valor de todos os jogos</dt><dd className="num text-right">{money(sum(bets))}</dd>
          <dt className="text-mute">Sorteios deste mês</dt><dd className="num text-right">{money(spent)}</dd>
        </dl>
      )}

      <details className="panel" open={bets.length === 0 || Boolean(preset)}>
        <summary className="flex min-h-11 cursor-pointer items-center text-lg">Registrar jogo</summary>
        <div className="mt-4"><BetForm modalities={listModalities()} today={today} preset={preset} haptics={user.haptics} /></div>
      </details>

      <BetList bets={bets} modalities={listModalities()} showSyndicate haptics={user.haptics} />

      <Link href="/boloes" transitionTypes={["nav-forward"]} className="panel block transition-colors hover:border-gold">
        <span className="block text-lg">Bolões</span>
        <span className="block text-sm text-mute">Quem participa, quantas cotas e quem já pagou</span>
      </Link>
    </div>
  );
}
