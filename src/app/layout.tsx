import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ORÁCULO", template: "%s · ORÁCULO" },
  description: "ORÁCULO — Além dos limites do acaso. Plataforma experimental do Projeto Laplace sobre os limites da previsibilidade.",
  // Adereço de produção: o site fica fora dos buscadores em qualquer domínio.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#090c0b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
