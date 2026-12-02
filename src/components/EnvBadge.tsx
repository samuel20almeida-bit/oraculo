import { ENV_COPY, type Environment } from "@/lib/format";

/** Identifica o ambiente por texto e cor — nunca só pela cor. */
export function EnvBadge({ environment, label }: { environment: Environment; label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm text-ivory">
      <span className={`h-2 w-2 rounded-full ${environment === "real" ? "bg-azul" : "bg-rubro"}`} aria-hidden="true" />
      {label ?? ENV_COPY[environment].kind}
    </span>
  );
}
