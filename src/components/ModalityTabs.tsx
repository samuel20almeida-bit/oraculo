import Link from "next/link";

/** Troca de modalidade por endereço (`?m=`), para telas montadas no servidor. */
export function ModalityTabs({ path, items, current }: { path: string; items: { id: string; name: string }[]; current: string }) {
  return (
    <nav aria-label="Modalidade" className="flex gap-2">
      {items.map((m) => (
        <Link key={m.id} href={`${path}?m=${m.id}`} replace scroll={false} aria-current={m.id === current ? "page" : undefined}
          className={`flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-xl border px-2 text-sm transition-colors ${m.id === current ? "border-gold text-ivory" : "border-line text-mute hover:text-ivory"}`}>
          {m.name}
        </Link>
      ))}
    </nav>
  );
}
