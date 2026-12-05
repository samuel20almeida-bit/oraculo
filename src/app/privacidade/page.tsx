import Link from "next/link";
import { Wordmark } from "@/components/OracleMark";

export const metadata = { title: "Privacidade" };

/** O que o site registra de verdade. Texto curto, sem juridiquês, fiel ao código. */
export default function PrivacidadePage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-6 py-10">
      <Link href="/" aria-label="ORÁCULO, voltar à página"><Wordmark width={132} /></Link>
      <h1 className="mt-12 text-4xl font-light">Privacidade</h1>
      <div className="mt-8 space-y-8 leading-relaxed text-mute">
        <section>
          <h2 className="mb-2 text-xl text-ivory">O que medimos na página</h2>
          <p>
            Se você aceitar o aviso de cookies, registramos, de forma anônima: a visita, as seções que apareceram na tela,
            o quanto do vídeo foi reproduzido, o botão escolhido e as etapas da tela de acesso. Guardamos também o tipo de
            aparelho (celular ou computador), o site de origem e os parâmetros de campanha do link (UTM).
          </p>
        </section>
        <section>
          <h2 className="mb-2 text-xl text-ivory">O que não registramos</h2>
          <p>
            Não guardamos endereço IP, nome, e-mail ou localização junto dessas medições. Não usamos cookies de terceiros,
            pixels de redes sociais nem ferramentas de publicidade. Nenhum dado é vendido ou compartilhado.
          </p>
        </section>
        <section id="compra" className="scroll-mt-8">
          <h2 className="mb-2 text-xl text-ivory">Compra e reembolso</h2>
          <p>
            Quando a venda está aberta, o acesso ao aplicativo custa R$ 47,00, em pagamento único. O pagamento é feito na
            página da Stripe: os dados do cartão ou do boleto ficam com ela e não chegam a este site. Recebemos apenas a
            confirmação, o valor e o e-mail informado, que usamos para liberar a criação da conta.
          </p>
          <p className="mt-3">
            Você pode desistir em até 7 dias depois da compra e receber o valor integral de volta, como prevê o Código de
            Defesa do Consumidor para compras feitas pela internet. {process.env.ORACULO_SUPPORT_EMAIL ? `Para pedir, escreva para ${process.env.ORACULO_SUPPORT_EMAIL}.` : "Para pedir, use o contato indicado no comprovante do pagamento."}
            Feito o reembolso, o acesso da conta é encerrado. Itens comprados à parte (Assistente, Protocolo do Ganhador e Noite do Sorteio) têm o mesmo prazo; o reembolso de um deles retira só aquele item.
          </p>
          <p className="mt-3">
            O ORÁCULO não prevê sorteios nem aumenta a chance de ganhar. Loterias são jogos de azar: jogue só o que pode perder.
          </p>
        </section>
        <section>
          <h2 className="mb-2 text-xl text-ivory">Como funciona</h2>
          <p>
            Ao aceitar, seu navegador cria dois identificadores aleatórios (um do aparelho e um da sessão), guardados só
            nele. Se você recusar, nada é registrado. Para mudar de ideia, apague os dados deste site nas configurações do
            navegador: o aviso volta a aparecer.
          </p>
        </section>
        <section>
          <h2 className="mb-2 text-xl text-ivory">Conta no aplicativo</h2>
          <p>
            Quem cria uma conta informa nome, e-mail e senha (guardada apenas como hash). As simulações ficam vinculadas à
            conta. A tela de acesso da página não pede nem envia nenhum dado.
          </p>
        </section>
        <p className="text-sm">ORÁCULO — A Revolução Laplace é uma obra de ficção científica. Esta página é um adereço de produção audiovisual.</p>
      </div>
    </main>
  );
}
