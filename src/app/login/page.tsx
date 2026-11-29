"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Emailed links can arrive with tokens after "#" (Supabase's older link style),
  // or with ?error=... from the callback. Handle both here.
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const err = qs.get("error") || hash.get("error_description");
    if (err) {
      setMode("magic");
      setMsg(`${err} Request a new sign-in link below.`);
    }
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (access_token && refresh_token) {
      const linkType = hash.get("type");
      setBusy(true);
      setMsg("Signing you in…");
      supabase()
        .auth.setSession({ access_token, refresh_token })
        .then(({ error }) => {
          if (error) {
            setMsg(error.message);
            setBusy(false);
            return;
          }
          window.history.replaceState(null, "", window.location.pathname);
          router.replace(linkType === "invite" || linkType === "recovery" ? "/settings" : "/boards");
          router.refresh();
        });
    }
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const sb = supabase();
    if (mode === "magic") {
      const { error } = await sb.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback`, shouldCreateUser: false },
      });
      setMsg(error ? error.message : "Check your inbox for a sign-in link.");
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) setMsg(error.message);
      else {
        router.replace("/boards");
        router.refresh();
      }
    }
    setBusy(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 to-slate-100 p-6">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-8 shadow-sm">
        <div>
          <div className="text-2xl font-bold">
            <span className="text-indigo-600">Pangea</span> Ops
          </div>
          <p className="mt-1 text-sm text-slate-500">Boards and CRM for the Pangea team.</p>
        </div>
        <div>
          <label className="label">Work email</label>
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {mode === "password" && (
          <div>
            <label className="label">Password</label>
            <input
              className="input"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        )}
        <button className="btn btn-primary w-full justify-center" disabled={busy}>
          {mode === "magic" ? "Email me a link" : "Sign in"}
        </button>
        <button
          type="button"
          className="w-full text-center text-xs text-slate-500 hover:text-indigo-600"
          onClick={() => setMode(mode === "magic" ? "password" : "magic")}
        >
          {mode === "magic" ? "Use a password instead" : "Email me a sign-in link instead"}
        </button>
        {msg && <p className="rounded bg-slate-100 p-2 text-sm text-slate-700">{msg}</p>}
        <p className="text-xs text-slate-400">Access is invite-only. Ask an admin to invite you.</p>
      </form>
    </main>
  );
}
