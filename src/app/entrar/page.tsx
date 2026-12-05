import { redirect } from "next/navigation";
import { Wordmark } from "@/components/OracleMark";
import { Nucleus } from "@/components/Nucleus";
import { SharedNucleus } from "@/components/Screen";
import { currentUser } from "@/server/auth";
import { billingEnabled } from "@/server/billing";
import { EntrarForm } from "./EntrarForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Entrar" };

export default async function EntrarPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-10">
      <Wordmark width={156} />
      <SharedNucleus><Nucleus className="mx-auto -my-6 w-[min(78vw,300px)]" /></SharedNucleus>
      <h1 className="relative z-10 text-[2.5rem] font-light leading-[1.15] tracking-tight sm:text-5xl">Além dos limites do acaso.</h1>
      <p className="mt-4 max-w-sm text-mute">
        Simule, compare e entenda a matemática por trás do acaso.
      </p>
      <EntrarForm paid={billingEnabled()} />
    </main>
  );
}
