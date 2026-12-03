import Link from "next/link";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/OracleMark";
import { currentUser } from "@/server/auth";
import { ForgotForm } from "./ForgotForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Esqueci a senha" };

export default async function EsqueciPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-10">
      <Link href="/entrar" aria-label="ORÁCULO, entrar"><Wordmark width={156} /></Link>
      <h1 className="mt-10 text-[2rem] font-light leading-[1.15] tracking-tight">Esqueci a senha</h1>
      <p className="mt-3 text-mute">Informe o e-mail da sua conta. Enviamos um link para você criar uma nova senha.</p>
      <ForgotForm />
    </main>
  );
}
