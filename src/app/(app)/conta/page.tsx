import Link from "next/link";
import { dateTime } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { verifyLedger } from "@/server/services";
import { isAdmin } from "@/server/tracking";
import { AccountForm } from "./AccountForm";

export const metadata = { title: "Minha conta" };

export default async function ContaPage() {
  const user = await requireUser();
  const db = await getDb();
  const [ledger, admin] = await Promise.all([verifyLedger(db, user.id), isAdmin(db, user)]);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-light">Minha conta</h1>
        <p className="mt-2 break-words text-mute">{user.email}, desde {dateTime(user.created_at)}.</p>
      </header>

      <AccountForm name={user.name} playSequence={user.play_sequence} reduceMotion={user.reduce_motion} sound={user.sound} haptics={user.haptics} remindEmail={user.remind_email} />

      <section aria-labelledby="avancado" className="space-y-2.5">
        <h2 id="avancado" className="text-xl">Para quem quer ir além</h2>
        <Link href="/assistente" className="panel block transition-colors hover:border-gold">
          <span className="block text-lg">Assistente</span>
          <span className="block text-sm text-mute">Tire dúvidas sobre os números do ORÁCULO</span>
        </Link>
        <Link href="/laboratorio" className="panel block transition-colors hover:border-gold">
          <span className="block text-lg">Laboratório de probabilidades</span>
          <span className="block text-sm text-mute">Monte Carlo e outros experimentos reproduzíveis</span>
        </Link>
        {admin && (
          <Link href="/painel" className="panel block transition-colors hover:border-gold">
            <span className="block text-lg">Painel da campanha</span>
            <span className="block text-sm text-mute">Visitas, retenção da VSL e conversão da página</span>
          </Link>
        )}
        <div className="panel">
          <h3 className="text-lg">Integridade dos registros</h3>
          <p className={`mt-1 flex items-start gap-2.5 text-sm ${ledger.ok ? "text-mute" : "text-rubro"}`}>
            {ledger.ok && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-verde" aria-hidden="true" />}
            {ledger.ok
              ? `${ledger.records} registro(s) conferido(s) agora. Nenhum foi alterado.`
              : `O registro ${ledger.brokenAt} foi alterado fora do ORÁCULO.`}
          </p>
        </div>
      </section>

      <div className="flex flex-wrap gap-x-6">
        <Link href="/protocolo" className="inline-flex min-h-11 items-center text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Protocolo do Ganhador</Link>
        <Link href="/noite" className="inline-flex min-h-11 items-center text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Noite do Sorteio</Link>
        <Link href="/?tutorial=1" className="inline-flex min-h-11 items-center text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Rever a apresentação</Link>
        <Link href="/sobre" className="inline-flex min-h-11 items-center text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Sobre</Link>
      </div>
    </div>
  );
}
