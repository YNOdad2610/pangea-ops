"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "./supabase/client";
import type { Profile } from "./types";

type TeamCtx = { me: Profile | null; team: Profile[]; byId: Record<string, Profile> };

const Ctx = createContext<TeamCtx>({ me: null, team: [], byId: {} });

export function TeamProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const [team, setTeam] = useState<Profile[]>([]);

  useEffect(() => {
    supabase()
      .from("profiles")
      .select("*")
      .order("full_name")
      .then(({ data }) => setTeam((data as Profile[]) ?? []));
  }, []);

  const byId = Object.fromEntries(team.map((p) => [p.id, p]));
  return <Ctx.Provider value={{ me: byId[userId] ?? null, team, byId }}>{children}</Ctx.Provider>;
}

export const useTeam = () => useContext(Ctx);

export function Avatar({ profile, size = 24 }: { profile?: Profile | null; size?: number }) {
  if (!profile) return null;
  const name = profile.full_name || profile.email;
  const initials = name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
  return (
    <span
      title={name}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white"
      style={{ width: size, height: size, background: profile.color, fontSize: size * 0.42 }}
    >
      {initials}
    </span>
  );
}
