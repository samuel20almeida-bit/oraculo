"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS: Record<string, React.ReactNode> = {
  central: <><path d="M4 11.5 12 5l8 6.5V20h-5v-5H9v5H4z" /></>,
  consulta: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  historico: <><path d="M5 6h14M5 12h14M5 18h9" /></>,
  laboratorio: <><path d="M9 3v6l-5 9a2 2 0 0 0 1.8 3h12.4a2 2 0 0 0 1.8-3l-5-9V3M8 3h8" /></>,
  orcamento: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M16 15h2" /></>,
  conta: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
};

export const NAV = [
  { href: "/", key: "central", label: "Início", bar: true },
  { href: "/consulta", key: "consulta", label: "Nova simulação", bar: false },
  { href: "/historico", key: "historico", label: "Histórico", bar: true },
  { href: "/laboratorio", key: "laboratorio", label: "Laboratório", bar: true },
  { href: "/orcamento", key: "orcamento", label: "Orçamento", bar: false },
  { href: "/conta", key: "conta", label: "Conta", bar: true },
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
  const active = (href: string) =>
    href === "/" ? pathname === "/" || pathname.startsWith("/consulta") || pathname.startsWith("/revelacao")
      : pathname.startsWith(href) || (href === "/conta" && pathname.startsWith("/orcamento"));
  const railActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href) || (href === "/consulta" && pathname.startsWith("/revelacao")));
  if (variant === "rail") {
    return (
      <nav aria-label="Principal" className="flex flex-col gap-1">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={railActive(n.href) ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 transition-colors ${railActive(n.href) ? "bg-surface text-gold" : "text-mute hover:text-ivory"}`}>
            <Icon name={n.key} />
            {n.label}
          </Link>
        ))}
      </nav>
    );
  }
  return (
    <nav aria-label="Principal" className="grid grid-cols-4">
      {NAV.filter((n) => n.bar).map((n) => (
        <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
          className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-xs transition-colors ${active(n.href) ? "text-gold" : "text-mute"}`}>
          <Icon name={n.key} />
          {n.label}
          {active(n.href) && <span className="absolute bottom-1.5 h-0.5 w-6 rounded-full bg-gold" aria-hidden="true" />}
        </Link>
      ))}
    </nav>
  );
}
