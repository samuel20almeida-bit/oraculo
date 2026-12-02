"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS: Record<string, React.ReactNode> = {
  central: <><circle cx="12" cy="12" r="3" /><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-30 12 12)" /></>,
  consulta: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  historico: <><path d="M5 6h14M5 12h14M5 18h9" /></>,
  laboratorio: <><path d="M9 3v6l-5 9a2 2 0 0 0 1.8 3h12.4a2 2 0 0 0 1.8-3l-5-9V3M8 3h8" /></>,
  orcamento: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M16 15h2" /></>,
  conta: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
};

export const NAV = [
  { href: "/", key: "central", label: "Central" },
  { href: "/consulta", key: "consulta", label: "Consultar" },
  { href: "/historico", key: "historico", label: "Histórico" },
  { href: "/laboratorio", key: "laboratorio", label: "Laboratório" },
  { href: "/orcamento", key: "orcamento", label: "Orçamento" },
  { href: "/conta", key: "conta", label: "Conta" },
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
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href) || (href === "/consulta" && pathname.startsWith("/revelacao")));
  if (variant === "rail") {
    return (
      <nav aria-label="Principal" className="flex flex-col gap-1">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${active(n.href) ? "bg-raised text-gold" : "text-mute hover:text-ivory"}`}>
            <Icon name={n.key} />
            {n.label}
          </Link>
        ))}
      </nav>
    );
  }
  return (
    <nav aria-label="Principal" className="grid grid-cols-6">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
          className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[0.66rem] ${active(n.href) ? "text-gold" : "text-mute"}`}>
          <Icon name={n.key} />
          {n.label}
        </Link>
      ))}
    </nav>
  );
}
