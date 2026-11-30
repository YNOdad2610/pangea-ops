"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { Avatar, useTeam } from "@/lib/team";

export default function SettingsPage() {
  const { me, team } = useTeam();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => setName(me?.full_name ?? ""), [me]);

  async function saveName() {
    if (!me) return;
    const { error } = await supabase().from("profiles").update({ full_name: name }).eq("id", me.id);
    setMsg(error ? error.message : "Name saved. Refresh to see it everywhere.");
  }

  async function savePassword() {
    const { error } = await supabase().auth.updateUser({ password });
    setMsg(error ? error.message : "Password updated.");
    setPassword("");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 sm:p-8">
      <h1 className="text-2xl font-semibold">Settings</h1>
      {msg && <p className="rounded bg-indigo-50 p-2 text-sm text-indigo-800">{msg}</p>}
      <section className="card space-y-3 p-5">
        <h2 className="font-medium">Your profile</h2>
        <label className="label">Display name</label>
        <div className="flex gap-2">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn btn-primary" onClick={saveName}>
            Save
          </button>
        </div>
        <label className="label pt-2">Set a password</label>
        <div className="flex gap-2">
          <input
            className="input"
            type="password"
            minLength={8}
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button className="btn btn-primary" onClick={savePassword} disabled={password.length < 8}>
            Update
          </button>
        </div>
      </section>
      <section className="card p-5">
        <h2 className="mb-3 font-medium">Team ({team.filter((t) => t.is_active).length})</h2>
        <ul className="divide-y divide-slate-100">
          {team.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
              <Avatar profile={p} />
              <span className="flex-1">{p.full_name}</span>
              <span className="text-slate-400">{p.email}</span>
              {!p.is_active && <span className="rounded bg-amber-100 px-1.5 text-xs text-amber-700">inactive</span>}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          Invite teammates from Supabase → Authentication → Users → Invite user.
        </p>
      </section>
    </div>
  );
}
