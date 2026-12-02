import { redirect } from "next/navigation";
import { Wordmark } from "@/components/OracleMark";
import { Sphere } from "@/components/Sphere";
import { currentUser } from "@/server/auth";
import { EntrarForm } from "./EntrarForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Entrar" };

export default async function EntrarPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-10">
      <Wordmark width={156} />
      <Sphere className="mx-auto -mb-4 mt-2 w-[min(70vw,260px)]" />
      <h1 className="text-[2.5rem] font-light leading-[1.15] tracking-tight sm:text-5xl">Além dos limites do acaso.</h1>
      <p className="mt-4 max-w-sm text-mute">
        Simule, compare e entenda a matemática por trás do acaso. No mundo real, simulações sem promessa
        de acerto; no universo Laplace, um simulador em que o futuro é calculável.
      </p>
      <EntrarForm />
    </main>
  );
}
