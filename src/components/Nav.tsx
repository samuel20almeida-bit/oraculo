"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS: Record<string, React.ReactNode> = {
  inicio: <path d="M4 11.5 12 5l8 6.5V20h-5v-5H9v5H4z" />,
  historico: <path d="M5 6h14M5 12h14M5 18h9" />,
  conta: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
};

/** Três áreas. Laboratório e ajustes técnicos ficam dentro de Minha conta. */
const NAV = [
  { href: "/", key: "inicio", label: "Início", match: ["/simulacao", "/e-se", "/assistente", "/jogos", "/boloes", "/estatisticas", "/noite"] },
  { href: "/historico", key: "historico", label: "Histórico", match: ["/comparar"] },
  { href: "/conta", key: "conta", label: "Minha conta", match: ["/laboratorio", "/sobre", "/painel", "/protocolo"] },
];

function Icon({ name }: { name: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

export function Nav({ variant }: { variant: "rail" | "bar" }) {
  const pathname = usePathname();
  const active = (n: (typeof NAV)[number]) =>
    n.href === "/" ? pathname === "/" || n.match.some((m) => pathname.startsWith(m)) : pathname.startsWith(n.href) || n.match.some((m) => pathname.startsWith(m));
  if (variant === "rail") {
    return (
      <nav aria-label="Principal" className="flex flex-col gap-1">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={active(n) ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 transition-colors ${active(n) ? "bg-surface text-gold" : "text-mute hover:text-ivory"}`}>
            <Icon name={n.key} />
            {n.label}
          </Link>
        ))}
      </nav>
    );
  }
  return (
    <nav aria-label="Principal" className="grid grid-cols-3">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={active(n) ? "page" : undefined}
          className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-xs transition-colors ${active(n) ? "text-gold" : "text-mute"}`}>
          <Icon name={n.key} />
          {n.label}
          {active(n) && <span className="absolute bottom-1.5 h-0.5 w-6 rounded-full bg-gold" aria-hidden="true" />}
        </Link>
      ))}
    </nav>
  );
}
