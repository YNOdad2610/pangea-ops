import { redirect } from "next/navigation";
import { serverSupabase } from "@/lib/supabase/server";
import { TeamProvider } from "@/lib/team";
import Sidebar from "@/components/Sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sb = await serverSupabase();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await sb.from("profiles").select("is_active").eq("id", user.id).maybeSingle();
  if (!profile?.is_active) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-lg font-semibold">Waiting for access</h1>
          <p className="mt-2 text-sm text-slate-500">
            You&apos;re signed in as {user.email}, but this account hasn&apos;t been activated for the Pangea
            workspace yet. Ask an admin to activate it.
          </p>
          <form action="/auth/signout" method="post" className="mt-4">
            <button className="btn btn-ghost">Sign out</button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <TeamProvider userId={user.id}>
      <div className="flex h-screen overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </TeamProvider>
  );
}
