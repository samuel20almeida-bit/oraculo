import Link from "next/link";
import { Wordmark } from "@/components/OracleMark";
import { passwordResetValid } from "@/server/auth";
import { ResetForm } from "./ResetForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nova senha", referrer: "no-referrer" as const };

export default async function RedefinirPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  const valid = await passwordResetValid(token);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-10">
      <Link href="/entrar" aria-label="ORÁCULO, entrar"><Wordmark width={156} /></Link>
      <h1 className="mt-10 text-[2rem] font-light leading-[1.15] tracking-tight">Nova senha</h1>
      {valid ? (
        <>
          <p className="mt-3 text-mute">Crie uma nova senha. As sessões abertas em outros aparelhos serão encerradas.</p>
          <ResetForm token={token} />
        </>
      ) : (
        <div className="mt-6 space-y-4">
          <p className="text-mute">Este link expirou ou já foi usado.</p>
          <Link href="/esqueci-a-senha" className="btn btn-primary w-full">Pedir um novo link</Link>
        </div>
      )}
    </main>
  );
}
