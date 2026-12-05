import Link from "next/link";
import { PROTOCOLO } from "@/components/extras/copy";
import { Returning } from "@/components/extras/Returning";
import { todayIn } from "@/core/bets";
import { requireUser } from "@/server/auth";
import { billingEnabled, extraOnSale } from "@/server/billing";
import { getDb } from "@/server/db";
import { isAdmin } from "@/server/tracking";
import { Envelope, type Phase } from "./Envelope";

export const metadata = { title: "Protocolo do Ganhador" };

const PHASES: Phase[] = [
  {
    when: "Na hora", title: "Antes de contar para alguém",
    steps: [
      { id: "conferir", title: "Confira de novo, por outro caminho", text: "Veja o resultado no site ou no aplicativo das Loterias Caixa, ou numa lotérica. Compare concurso, data e cada dezena com o bilhete." },
      { id: "bilhete", title: "Identifique o bilhete", text: "O bilhete é ao portador: a Caixa paga a quem o apresenta. Escreva nome completo e CPF no verso, à caneta, antes de sair de casa com ele." },
      { id: "fotos", title: "Fotografe frente e verso", text: "Guarde as fotos em dois lugares. Guarde o bilhete seco, sem dobrar em cima do código de barras." },
      { id: "silencio", title: "Avise só o grupo", text: "Nada em rede social, nada em grupo aberto. Quem precisa saber agora é quem tem cota." },
    ],
  },
  {
    when: "Dias 1 e 2", title: "O combinado do grupo, por escrito",
    steps: [
      { id: "lista", title: "Feche a lista de quem participou", text: "Use o registro do bolão no ORÁCULO: participantes, cotas e quem pagou. Mande o link de consulta no grupo para todos verem a mesma lista." },
      { id: "acordo", title: "Registre a divisão antes de retirar", text: "Um texto simples com nome, CPF e cotas de cada um e a regra de divisão. Peça que cada participante confirme por escrito no grupo." },
      { id: "quem", title: "Combine quem vai à agência", text: "Se puder, vá mais de uma pessoa. Pergunte na agência se o pagamento pode sair já dividido entre os participantes." },
      { id: "repasse", title: "Antes de repassar dinheiro, pergunte sobre imposto", text: "Receber tudo numa conta e transferir depois pode ser tratado como doação, com imposto estadual. Um contador resolve isso em uma conversa." },
    ],
  },
  {
    when: "Dias 2 a 5", title: "A retirada",
    steps: [
      { id: "onde", title: "Saiba onde o seu prêmio é pago", text: "Valores menores são pagos em lotéricas; acima do limite definido pela Caixa, só nas agências. Confira o limite vigente no site das Loterias Caixa." },
      { id: "documentos", title: "Leve o bilhete original, documento com foto e CPF", text: "Sem o bilhete original não há pagamento. Em aposta feita pela internet, vale o comprovante da própria conta da aposta." },
      { id: "prazo", title: "Não deixe passar de 90 dias", text: "O prêmio prescreve 90 dias depois da data do sorteio. Em Meus jogos, o ORÁCULO mostra a data limite de cada jogo." },
      { id: "valor-alto", title: "Prêmio alto não sai no mesmo dia", text: "A Caixa informa um prazo de dias úteis para pagar valores maiores depois da apresentação do bilhete na agência. Pergunte o prazo no atendimento." },
    ],
  },
  {
    when: "Dias 5 a 7", title: "Depois do dinheiro",
    steps: [
      { id: "golpes", title: "Desconfie de quem aparecer", text: "Ninguém cobra taxa para liberar prêmio. A Caixa não liga pedindo senha, código ou depósito. Recuse \"assessor\", investimento garantido e pedido urgente." },
      { id: "imposto", title: "Guarde o comprovante para o imposto de renda", text: "O imposto sobre prêmio de loteria é retido na fonte. No ano seguinte, o valor entra na declaração como rendimento de tributação exclusiva." },
      { id: "calma", title: "Trinta dias sem decisão grande", text: "Deixe o dinheiro numa aplicação simples e segura. Não assine contrato, não empreste e não compre nada grande no primeiro mês." },
      { id: "prestar", title: "Feche as contas com o grupo", text: "Informe o valor do prêmio no bolão: o ORÁCULO calcula a parte de cada cota e o registro fica no link de consulta." },
    ],
  },
];

export default async function ProtocoloPage({ searchParams }: { searchParams: Promise<{ comprado?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const allowed = !billingEnabled() || user.protocolo || await isAdmin(await getDb(), user);
  const onSale = extraOnSale("protocolo", todayIn());
  return (
    <div className="space-y-6">
      <header>
        <Link href="/conta" transitionTypes={["nav-back"]} className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Minha conta</Link>
        <h1 className="mt-2 text-3xl font-light">{PROTOCOLO.name}</h1>
        <p className="mt-2 text-mute">Os primeiros 7 dias depois que o bolão ganha, passo a passo.</p>
      </header>
      {allowed ? <Envelope phases={PHASES} /> : sp.comprado === "1" ? <Returning /> : (
        <div className="panel space-y-4" data-oferta-protocolo>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-lg">{PROTOCOLO.name}</p>
            {onSale && <p className="num whitespace-nowrap text-2xl font-light text-gold">{PROTOCOLO.price}</p>}
          </div>
          <p className="text-mute">{PROTOCOLO.lead}</p>
          <ul className="space-y-2 text-[0.95rem]">
            {PROTOCOLO.points.map((x) => (
              <li key={x} className="flex items-start gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" /><span>{x}</span></li>
            ))}
          </ul>
          {onSale ? (
            <>
              <a href="/api/checkout/extra?item=protocolo" className="btn btn-primary w-full">Incluir o Protocolo</a>
              <p className="text-sm text-mute">Pagamento único, na página da Stripe. Você pode desistir em até 7 dias e receber o valor de volta.</p>
            </>
          ) : <p className="text-mute">O Protocolo não faz parte desta conta e ainda não está à venda.</p>}
        </div>
      )}
    </div>
  );
}
