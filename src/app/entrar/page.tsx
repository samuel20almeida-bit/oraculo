import { redirect } from "next/navigation";
import { OracleMark } from "@/components/OracleMark";
import { currentUser } from "@/server/auth";
import { EntrarForm } from "./EntrarForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Entrar" };

export default async function EntrarPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <OracleMark size={72} className="mb-8" />
      <h1 className="text-[2.6rem] font-light leading-[1.05]">Além dos limites do acaso.</h1>
      <p className="mt-4 max-w-sm text-mute">
        O ORÁCULO investiga até onde um sorteio pode ser previsto. No mundo real, entrega simulações
        honestas; no universo Laplace, um simulador onde o futuro é calculável.
      </p>
      <EntrarForm />
    </main>
  );
}
