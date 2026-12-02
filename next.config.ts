import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (Postgres em WASM) e pg rodam apenas no servidor e não devem ser empacotados.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: {
    "/**": ["./supabase/migrations/*.sql"],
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
