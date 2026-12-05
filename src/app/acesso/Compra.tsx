import Link from "next/link";
import { Wordmark } from "@/components/OracleMark";
import { Sphere } from "@/components/Sphere";
import { Tracker } from "@/components/landing/Tracker";

/** Compra de verdade: resumo do que é vendido e saída para a página de pagamento da Stripe. */
export function Compra({ price, label, items, assistant, protocolo, ended, canceled }: { price: string; label: string; items: string[]; assistant: boolean; protocolo: boolean; ended: boolean; canceled: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-obsidian">
      <Tracker recording={false} view="checkout_view" />
      <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-6">
        <Link href="/?pagina=1" aria-label="ORÁCULO, voltar à página"><Wordmark width={132} /></Link>
        <Link href="/entrar" className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Já tenho conta</Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16 pt-6">
        <Sphere orbit={false} className="mx-auto -mb-10 w-44" />
        <h1 className="relative z-10 text-center text-3xl font-light">Acesso ao ORÁCULO</h1>
        {ended && <p role="status" className="mt-6 rounded-xl border border-line p-4 text-center text-mute">A compra ligada a esta conta foi reembolsada. Para voltar a usar o aplicativo, faça uma nova compra.</p>}
        {canceled && <p role="status" className="mt-6 text-center text-mute">O pagamento não foi concluído. Nada foi cobrado.</p>}
        <div className="mt-8 rounded-2xl border border-gold/30 bg-surface p-6 shadow-[0_24px_60px_-28px_rgb(217_188_117/.5)]">
          <p className="text-sm text-mute">{label}</p>
          <p className="mt-2 whitespace-nowrap text-5xl font-light tabular-nums">{price}</p>
          <p className="mt-1 text-sm text-mute">Pagamento único. Sem mensalidade.</p>
          <ul className="mt-6 space-y-2.5 border-t border-line pt-5 text-[0.95rem]">
            {items.map((x) => (
              <li key={x} className="flex items-start gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" /><span>{x}</span></li>
            ))}
          </ul>
        </div>
        {protocolo && (
          <div className="mt-4 rounded-2xl border border-dashed border-line p-5" data-bump="protocolo">
            <p className="flex items-baseline justify-between gap-3"><span className="text-lg">Protocolo do Ganhador</span><span className="num whitespace-nowrap text-gold">+ R$ 9,90</span></p>
            <p className="mt-1 text-sm text-mute">Opcional, pagamento único. Um envelope lacrado na sua conta com o passo a passo dos primeiros 7 dias se o bolão ganhar: onde retirar, o prazo de 90 dias, como registrar a divisão e os golpes mais comuns. Você marca na página de pagamento.</p>
          </div>
        )}
        {assistant && !protocolo && (
          <div className="mt-4 rounded-2xl border border-dashed border-line p-5" data-bump>
            <p className="flex items-baseline justify-between gap-3"><span className="text-lg">Assistente</span><span className="num whitespace-nowrap text-gold">+ R$ 19,90</span></p>
            <p className="mt-1 text-sm text-mute">Opcional, pagamento único. Tire dúvidas sobre probabilidade, seus jogos e as estatísticas, em até 15 perguntas por dia. Você marca na página de pagamento, ou compra depois, de dentro do aplicativo.</p>
          </div>
        )}
        {/* Navegação comum: a rota guarda a referência da compra e redireciona para a Stripe. */}
        <a href="/api/checkout" data-track="checkout_confirm" className="btn btn-primary mt-6 w-full">Ir para o pagamento</a>
        <div className="mt-6 space-y-3 text-sm leading-snug text-mute">
          <p>O pagamento é feito na página da Stripe, com cartão ou boleto. Os dados do cartão não passam por este site.</p>
          <p>O ORÁCULO não prevê sorteios nem aumenta a chance de ganhar. Ele organiza seus jogos, confere resultados e mostra a matemática e o histórico dos concursos.</p>
          <p>Você pode desistir em até 7 dias depois da compra e receber o valor de volta. <Link href="/privacidade#compra" className="underline underline-offset-4 hover:text-ivory">Compra e reembolso</Link></p>
        </div>
      </main>
    </div>
  );
}
