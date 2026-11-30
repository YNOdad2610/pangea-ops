"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRightLeft, Handshake, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { Avatar, useTeam } from "@/lib/team";
import Cell from "./Cell";
import MoveToBoardDialog from "./MoveToBoardDialog";
import type { Deal, Item, ItemUpdate } from "@/lib/types";
import type { BoardApi } from "./useBoard";

export default function ItemPanel({
  item,
  api,
  onClose,
  onUpdatesChanged,
}: {
  item: Item;
  api: BoardApi;
  onClose: () => void;
  onUpdatesChanged: () => void;
}) {
  const { byId } = useTeam();
  const [updates, setUpdates] = useState<ItemUpdate[]>([]);
  const [body, setBody] = useState("");
  const [deals, setDeals] = useState<Pick<Deal, "id" | "name">[]>([]);
  const [tab, setTab] = useState<"updates" | "fields">("updates");
  const [boardMove, setBoardMove] = useState(false);

  useEffect(() => {
    const sb = supabase();
    const load = () =>
      sb
        .from("item_updates")
        .select("*")
        .eq("item_id", item.id)
        .order("created_at", { ascending: false })
        .then(({ data }) => setUpdates((data as ItemUpdate[]) ?? []));
    load();
    sb.from("deals")
      .select("id,name")
      .order("name")
      .then(({ data }) => setDeals(data ?? []));
    const ch = sb
      .channel(`item-${item.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "item_updates", filter: `item_id=eq.${item.id}` }, load)
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [item.id]);

  async function post() {
    if (!body.trim()) return;
    const { data, error } = await supabase()
      .from("item_updates")
      .insert({ item_id: item.id, body: body.trim() })
      .select()
      .single();
    if (error) return alert(error.message);
    setUpdates((u) => [data as ItemUpdate, ...u]);
    setBody("");
    onUpdatesChanged();
  }

  async function removeUpdate(id: string) {
    await supabase().from("item_updates").delete().eq("id", id);
    setUpdates((u) => u.filter((x) => x.id !== id));
    onUpdatesChanged();
  }

  const group = api.groups.find((g) => g.id === item.group_id);

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-slate-900/20" onMouseDown={onClose}>
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-2 border-b border-slate-200 p-4 pt-[max(1rem,env(safe-area-inset-top))] sm:p-5">
          <div className="flex-1">
            <div className="mb-1 text-xs font-medium" style={{ color: group?.color }}>
              {group?.name}
            </div>
            <input
              className="w-full text-xl font-semibold outline-none"
              defaultValue={item.name}
              key={item.name}
              onBlur={(e) => e.target.value.trim() && api.updateItem(item.id, { name: e.target.value.trim() })}
            />
          </div>
          <button
            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
            title="Delete item"
            onClick={() => {
              if (confirm(`Delete "${item.name}"?`)) {
                api.deleteItem(item.id);
                onClose();
              }
            }}
          >
            <Trash2 size={18} />
          </button>
          <button className="rounded p-1 text-slate-400 hover:bg-slate-100" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-2 text-sm sm:px-5">
          <span className="text-slate-500">Group</span>
          <select
            className="input w-auto max-w-[60%] py-1"
            value={item.group_id}
            onChange={(e) => api.updateItem(item.id, { group_id: e.target.value, position: Date.now() / 1e6 })}
          >
            {[...api.groups]
              .sort((a, b) => a.position - b.position)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
          </select>
          <button className="btn btn-ghost ml-auto py-1" onClick={() => setBoardMove(true)}>
            <ArrowRightLeft size={14} /> Move to board
          </button>
        </div>

        <div className="flex gap-4 border-b border-slate-200 px-4 text-sm sm:px-5">
          {(["updates", "fields"] as const).map((t) => (
            <button
              key={t}
              className={`border-b-2 py-2 capitalize ${
                tab === t ? "border-indigo-600 font-medium text-indigo-700" : "border-transparent text-slate-500"
              }`}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
          {tab === "fields" && (
            <div className="space-y-3">
              {api.columns.map((c) => (
                <div key={c.id} className="flex items-center gap-3">
                  <div className="w-24 shrink-0 text-sm text-slate-500 sm:w-32">{c.name}</div>
                  <div className="h-9 flex-1 overflow-hidden rounded border border-slate-200">
                    <Cell
                      column={c}
                      value={item.values[c.id] ?? null}
                      onChange={(v) => api.setValue(item.id, c.id, v)}
                      onLabelsChange={(l) => api.setColumnLabels(c.id, l)}
                    />
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-3 border-t border-slate-100 pt-3">
                <div className="flex w-24 shrink-0 items-center gap-1 text-sm text-slate-500 sm:w-32">
                  <Handshake size={14} /> CRM deal
                </div>
                <select
                  className="input"
                  value={item.deal_id ?? ""}
                  onChange={(e) => api.updateItem(item.id, { deal_id: e.target.value || null })}
                >
                  <option value="">— Not linked —</option>
                  {deals.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              {item.deal_id && (
                <Link href={`/crm/deals/${item.deal_id}`} className="ml-28 text-sm sm:ml-36 text-indigo-600 hover:underline">
                  Open deal →
                </Link>
              )}
            </div>
          )}

          {tab === "updates" && (
            <div className="space-y-4">
              <div className="card p-3">
                <textarea
                  className="w-full resize-none text-sm outline-none"
                  rows={3}
                  placeholder="Write an update…"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) post();
                  }}
                />
                <div className="flex justify-end">
                  <button className="btn btn-primary" onClick={post} disabled={!body.trim()}>
                    Update
                  </button>
                </div>
              </div>
              {updates.map((u) => (
                <div key={u.id} className="card group p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm">
                    <Avatar profile={u.author_id ? byId[u.author_id] : null} />
                    <span className="font-medium">{u.author_id ? byId[u.author_id]?.full_name : "Someone"}</span>
                    <span className="text-xs text-slate-400">{new Date(u.created_at).toLocaleString()}</span>
                    <button
                      className="ml-auto text-slate-300 hover:text-red-500 sm:opacity-0 sm:group-hover:opacity-100"
                      onClick={() => removeUpdate(u.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-slate-700">{u.body}</p>
                </div>
              ))}
              {updates.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-400">No updates yet for this item.</p>
              )}
            </div>
          )}
        </div>
      </div>
      {boardMove && (
        <MoveToBoardDialog item={item} api={api} onClose={() => setBoardMove(false)} onMoved={onClose} />
      )}
    </div>
  );
}
