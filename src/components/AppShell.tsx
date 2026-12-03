import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Wordmark } from "@/components/OracleMark";
import { Screen } from "@/components/Screen";

/** Moldura do aplicativo: marca, três áreas de navegação e conteúdo. */
export function AppShell({ reduceMotion, children }: { reduceMotion: boolean; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1120px]" data-reduce-motion={reduceMotion}>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line px-5 py-7 lg:flex">
        <Link href="/" aria-label="ORÁCULO, início"><Wordmark /></Link>
        <div className="mt-10"><Nav variant="rail" /></div>
        <p className="mt-auto text-sm leading-snug text-mute">Projeto Laplace</p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="px-6 pt-6 lg:hidden">
          <Link href="/" aria-label="ORÁCULO, início"><Wordmark /></Link>
        </header>
        <main className="mx-auto w-full max-w-2xl flex-1 px-6 pb-28 pt-6 lg:px-8 lg:pb-12 lg:pt-10"><Screen>{children}</Screen></main>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-obsidian/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <Nav variant="bar" />
      </div>
    </div>
  );
}
