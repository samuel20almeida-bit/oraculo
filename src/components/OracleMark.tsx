/* eslint-disable @next/next/no-img-element */
/**
 * Marca ORÁCULO. Usa os arquivos do Brand Kit 2.0 (public/brand): o kit
 * proíbe recriar o lettering com uma fonte comum.
 */

/** Símbolo isolado (Núcleo Laplace). Mínimo de 32 px. */
export function OracleMark({ size = 32, className }: { size?: number; className?: string }) {
  return <img src="/brand/simbolo.png" width={size} height={size} alt="" aria-hidden="true" className={className} />;
}

/** Assinatura principal para fundo escuro. Mínimo de 120 px de largura. */
export function Wordmark({ width = 148, className = "" }: { width?: number; className?: string }) {
  return <img src="/brand/logo.png" width={width} height={Math.round((width * 479) / 2206)} alt="ORÁCULO" className={className} />;
}
