"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Building2, Handshake, LayoutGrid, LogOut, Settings, Users } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { Avatar, useTeam } from "@/lib/team";
import type { Board } from "@/lib/types";

export default function Sidebar({ onNavigate }: { onNavigate?: () => void } = {}) {
  const path = usePathname();
  const { me } = useTeam();
  const [boards, setBoards] = useState<Board[]>([]);

  useEffect(() => {
    const load = () =>
      supabase()
        .from("boards")
        .select("*")
        .order("position")
        .then(({ data }) => setBoards((data as Board[]) ?? []));
    load();
    window.addEventListener("boards-changed", load);
    return () => window.removeEventListener("boards-changed", load);
  }, []);

  const link = (href: string, label: React.ReactNode, icon?: React.ReactNode, exact = false) => {
    const active = exact ? path === href : path.startsWith(href);
    return (
      <Link
        href={href}
        onClick={onNavigate}
        className={clsx(
          "flex items-center gap-2 truncate rounded-md px-2 py-2 text-sm md:py-1.5",
          active ? "bg-indigo-50 font-medium text-indigo-700" : "text-slate-600 hover:bg-slate-100"
        )}
      >
        {icon}
        <span className="truncate">{label}</span>
      </Link>
    );
  };

  return (
    <aside className="flex w-full shrink-0 flex-col border-r border-slate-200 bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] md:w-60 md:pt-0 md:pb-0">
      <div className="px-4 py-4 text-lg font-bold">
        <span className="text-indigo-600">Pangea</span> Ops
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-2">
        <div>
          <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Work</div>
          {link("/boards", "All boards", <LayoutGrid size={16} />, true)}
          <div className="mt-1 space-y-0.5">
            {boards.map((b) => (
              <div key={b.id}>{link(`/boards/${b.id}`, `${b.icon ?? "📋"} ${b.name}`)}</div>
            ))}
          </div>
        </div>
        <div>
          <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">CRM</div>
          {link("/crm/deals", "Deals", <Handshake size={16} />)}
          {link("/crm/companies", "Companies", <Building2 size={16} />)}
          {link("/crm/contacts", "Contacts", <Users size={16} />)}
        </div>
      </nav>
      <div className="flex items-center gap-2 border-t border-slate-200 p-3">
        <Avatar profile={me} size={28} />
        <div className="min-w-0 flex-1 truncate text-sm">{me?.full_name ?? me?.email}</div>
        <Link href="/settings" onClick={onNavigate} className="text-slate-400 hover:text-slate-700" title="Settings">
          <Settings size={16} />
        </Link>
        <form action="/auth/signout" method="post">
          <button className="text-slate-400 hover:text-slate-700" title="Sign out">
            <LogOut size={16} />
          </button>
        </form>
      </div>
    </aside>
  );
}
