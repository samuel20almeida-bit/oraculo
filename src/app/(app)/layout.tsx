import { AppShell } from "@/components/AppShell";
import { requireUser } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <AppShell reduceMotion={user.reduce_motion}>{children}</AppShell>;
}
