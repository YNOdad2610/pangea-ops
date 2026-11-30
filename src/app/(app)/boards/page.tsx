"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { BOARD_TEMPLATES, GROUP_COLORS, defaultSettings } from "@/lib/defaults";
import type { Board } from "@/lib/types";

const ICONS = ["📋", "🚀", "📣", "🎯", "🛠️", "📅", "💡", "🤝", "📈", "🧪"];

export default function BoardsPage() {
  const router = useRouter();
  const [boards, setBoards] = useState<Board[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [template, setTemplate] = useState("project");
  const [icon, setIcon] = useState("📋");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sb = supabase();
    sb.from("boards")
      .select("*")
      .order("position")
      .then(({ data }) => setBoards((data as Board[]) ?? []));
    sb.from("items")
      .select("board_id")
      .then(({ data }) => {
        const c: Record<string, number> = {};
        (data ?? []).forEach((r: { board_id: string }) => (c[r.board_id] = (c[r.board_id] ?? 0) + 1));
        setCounts(c);
      });
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const sb = supabase();
    const tpl = BOARD_TEMPLATES[template];
    const { data: board, error } = await sb
      .from("boards")
      .insert({ name: name.trim(), icon, position: Date.now() })
      .select()
      .single();
    if (error || !board) {
      alert(error?.message);
      setBusy(false);
      return;
    }
    await sb.from("board_groups").insert(
      tpl.groups.map((g, i) => ({
        board_id: board.id,
        name: g,
        color: GROUP_COLORS[i % GROUP_COLORS.length],
        position: i,
      }))
    );
    await sb.from("board_columns").insert(
      tpl.columns.map((c, i) => ({
        board_id: board.id,
        name: c.name,
        type: c.type,
        settings: defaultSettings(c.type),
        position: i,
        width: c.type === "text" ? 220 : 150,
      }))
    );
    window.dispatchEvent(new Event("boards-changed"));
    router.push(`/boards/${board.id}`);
  }

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Boards</h1>
          <p className="text-sm text-slate-500">Everything the Pangea team is working on.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          <Plus size={16} /> New board
        </button>
      </div>

      {creating && (
        <form onSubmit={create} className="card mb-6 space-y-4 p-5">
          <div className="flex gap-3">
            <div>
              <label className="label">Icon</label>
              <select className="input w-20" value={icon} onChange={(e) => setIcon(e.target.value)}>
                {ICONS.map((i) => (
                  <option key={i}>{i}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="label">Board name</label>
              <input
                autoFocus
                className="input"
                placeholder="e.g. Q1 launch"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="label">Template</label>
            <div className="flex gap-2">
              {Object.entries(BOARD_TEMPLATES).map(([key, t]) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => setTemplate(key)}
                  className={`rounded-md border px-3 py-2 text-left text-sm ${
                    template === key ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="font-medium">{t.label}</div>
                  <div className="text-xs text-slate-500">{t.columns.map((c) => c.name).join(" · ")}</div>
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button className="btn btn-primary" disabled={busy}>
              Create board
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {boards.map((b) => (
          <Link key={b.id} href={`/boards/${b.id}`} className="card p-5 transition hover:shadow-md">
            <div className="text-2xl">{b.icon}</div>
            <div className="mt-2 font-medium">{b.name}</div>
            <div className="text-sm text-slate-500">{counts[b.id] ?? 0} items</div>
          </Link>
        ))}
        {boards.length === 0 && !creating && (
          <div className="col-span-full rounded-lg border-2 border-dashed border-slate-200 p-10 text-center text-slate-500">
            No boards yet. Create your first one.
          </div>
        )}
      </div>
    </div>
  );
}
