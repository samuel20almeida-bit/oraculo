import Link from "next/link";

export const metadata = { title: "Sobre" };

/**
 * Único lugar do aplicativo com os avisos. As telas da experiência são
 * imersivas por exigência de cena; a informação continua acessível aqui.
 */
export default function SobrePage() {
  return (
    <div className="space-y-5">
      <header>
        <Link href="/conta" className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Minha conta</Link>
        <h1 className="mt-2 text-3xl font-light">Sobre</h1>
      </header>
      <div className="panel space-y-3 text-mute">
        <p>
          ORÁCULO é uma obra de ficção do universo do Projeto Laplace, criada para uso cinematográfico.
        </p>
        <p>
          O aplicativo não prevê sorteios reais. As combinações são geradas por sorteio uniforme: todas têm a
          mesma chance, e a probabilidade exibida em cada registro é a probabilidade matemática real.
        </p>
        <p>
          Não realiza apostas, não processa pagamentos e não promete ganhos.
        </p>
      </div>
    </div>
  );
}
