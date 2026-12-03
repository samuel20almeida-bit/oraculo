import type { MetadataRoute } from "next";

/** Aplicativo instalável: abre em tela cheia, direto no início. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ORÁCULO",
    short_name: "ORÁCULO",
    description: "Além dos limites do acaso. Projeto Laplace.",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#050505",
    theme_color: "#050505",
    icons: [
      { src: "/icones/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icones/app-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Histórico", url: "/historico" },
      { name: "E se eu tivesse jogado?", url: "/e-se" },
      { name: "Assistente", url: "/assistente" },
    ],
  };
}
