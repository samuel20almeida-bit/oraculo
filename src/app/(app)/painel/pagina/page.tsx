import Link from "next/link";
import { notFound } from "next/navigation";
import { DEFAULT_PAGE_CONTENT } from "@/content/pagina";
import { dateTime } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { getPageContent, pageContentInfo } from "@/server/content";
import { getDb } from "@/server/db";
import { isAdmin } from "@/server/tracking";
import { Editor } from "./Editor";

export const metadata = { title: "Editar página" };

export default async function EditarPaginaPage() {
  const user = await requireUser();
  const db = await getDb();
  if (!(await isAdmin(db, user))) notFound();
  const [content, info] = await Promise.all([getPageContent(db), pageContentInfo(db)]);
  return (
    <div className="space-y-6">
      <header>
        <Link href="/painel" className="text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Painel da campanha</Link>
        <h1 className="mt-2 text-3xl font-light">Editar página</h1>
        <p className="mt-2 text-mute">
          O que você salvar aqui aparece na página de vendas na hora.{" "}
          {info.edited && info.updatedAt ? `Última alteração em ${dateTime(info.updatedAt)}.` : "A página está com o texto original."}
        </p>
      </header>
      <Editor initial={content} original={DEFAULT_PAGE_CONTENT} edited={info.edited} canUndo={info.versions >= 2} />
    </div>
  );
}
