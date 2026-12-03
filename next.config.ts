import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (Postgres em WASM) e pg rodam apenas no servidor e não devem ser empacotados.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: {
    "/**": ["./supabase/migrations/*.sql"],
    // Fontes do cartão de compartilhamento (lidas do disco em tempo de execução).
    "/simulacao/[id]/cartao": ["./node_modules/@fontsource/dejavu-mono/files/dejavu-mono-latin-*-normal.woff"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
