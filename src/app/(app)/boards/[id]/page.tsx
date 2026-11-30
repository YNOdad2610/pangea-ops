"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Columns3, Plus, Search, Table2, Trash2, User } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useTeam } from "@/lib/team";
import { useBoard } from "@/components/board/useBoard";
import GroupTable from "@/components/board/GroupTable";
import GroupCards from "@/components/board/GroupCards";
import { useIsMobile } from "@/lib/useIsMobile";
import KanbanView from "@/components/board/KanbanView";
import ItemPanel from "@/components/board/ItemPanel";

export default function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const api = useBoard(id);
  const { me } = useTeam();
  const mobile = useIsMobile();
  const [view, setView] = useState<"table" | "kanban">("table");
  const [query, setQuery] = useState("");
  const [mine, setMine] = useState(false);
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [updateCounts, setUpdateCounts] = useState<Record<string, number>>({});
  const [kanbanCol, setKanbanCol] = useState<string | null>(null);

  const itemIds = api.items.map((i) => i.id).join(",");
  const loadCounts = useCallback(async () => {
    const ids = itemIds ? itemIds.split(",") : [];
    if (!ids.length) return setUpdateCounts({});
    const { data } = await supabase().from("item_updates").select("item_id").in("item_id", ids);
    const c: Record<string, number> = {};
    (data ?? []).forEach((r: { item_id: string }) => (c[r.item_id] = (c[r.item_id] ?? 0) + 1));
    setUpdateCounts(c);
  }, [itemIds]);
  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  const personCols = api.columns.filter((c) => c.type === "person");
  const labelCols = api.columns.filter((c) => c.type === "status" || c.type === "priority");
  const activeKanbanCol = labelCols.find((c) => c.id === kanbanCol) ?? labelCols[0];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return api.items
      .filter((i) => !q || i.name.toLowerCase().includes(q))
      .filter(
        (i) =>
          !mine ||
          !me ||
          personCols.some((c) => Array.isArray(i.values[c.id]) && (i.values[c.id] as string[]).includes(me.id))
      )
      .sort((a, b) => a.position - b.position);
  }, [api.items, query, mine, me, personCols]);

  const groups = [...api.groups].sort((a, b) => a.position - b.position);
  const current = api.items.find((i) => i.id === openItem);

  if (api.loading) return <div className="p-8 text-slate-400">Loading board…</div>;
  if (api.error || !api.board) return <div className="p-8 text-slate-500">{api.error ?? "Board not found."}</div>;

  return (
    <div className="p-3 sm:p-6">
      <header className="mb-3 sm:mb-4">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{api.board.icon}</span>
          <input
            key={api.board.name}
            className="min-w-0 flex-1 bg-transparent text-xl font-semibold outline-none sm:text-2xl"
            defaultValue={api.board.name}
            onBlur={(e) => e.target.value.trim() && api.updateBoard({ name: e.target.value.trim() })}
          />
          <button
            className="btn btn-ghost text-red-600"
            onClick={async () => {
              if (!confirm(`Delete board "${api.board!.name}" and everything in it?`)) return;
              await api.deleteBoard();
              window.dispatchEvent(new Event("boards-changed"));
              router.push("/boards");
            }}
          >
            <Trash2 size={16} />
          </button>
        </div>
        <input
          key={api.board.description ?? ""}
          className="mt-1 w-full bg-transparent text-sm text-slate-500 outline-none placeholder:text-slate-300"
          placeholder="Add a board description"
          defaultValue={api.board.description ?? ""}
          onBlur={(e) => api.updateBoard({ description: e.target.value || null })}
        />
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 sm:mb-5">
        <div className="mr-2 flex rounded-md border border-slate-200 bg-white p-0.5">
          <ViewBtn active={view === "table"} onClick={() => setView("table")} icon={<Table2 size={14} />}>
            {mobile ? "List" : "Main table"}
          </ViewBtn>
          <ViewBtn active={view === "kanban"} onClick={() => setView("kanban")} icon={<Columns3 size={14} />}>
            Kanban
          </ViewBtn>
        </div>
        <button className="btn btn-primary" onClick={() => groups[0] && api.addItem(groups[0].id, "New item")}>
          <Plus size={14} /> New item
        </button>
        <div className="relative order-last w-full sm:order-none sm:w-auto">
          <Search size={14} className="absolute left-2 top-2 text-slate-400" />
          <input
            className="input w-full pl-7 sm:w-52"
            placeholder="Search items"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {personCols.length > 0 && (
          <button
            className={`btn ${mine ? "bg-indigo-50 text-indigo-700" : "btn-ghost"}`}
            onClick={() => setMine(!mine)}
          >
            <User size={14} /> My items
          </button>
        )}
        {view === "table" && (
          <button className="btn btn-ghost" onClick={() => api.addGroup()}>
            <Plus size={14} /> Add group
          </button>
        )}
        {view === "kanban" && labelCols.length > 1 && (
          <select
            className="input w-auto"
            value={activeKanbanCol?.id}
            onChange={(e) => setKanbanCol(e.target.value)}
          >
            {labelCols.map((c) => (
              <option key={c.id} value={c.id}>
                Lanes by: {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {view === "table" &&
        mobile &&
        groups.map((g) => (
          <GroupCards
            key={g.id}
            group={g}
            items={visible.filter((i) => i.group_id === g.id)}
            api={api}
            updateCounts={updateCounts}
            onOpenItem={setOpenItem}
          />
        ))}

      {view === "table" &&
        !mobile &&
        groups.map((g) => (
          <GroupTable
            key={g.id}
            group={g}
            items={visible.filter((i) => i.group_id === g.id)}
            api={api}
            updateCounts={updateCounts}
            onOpenItem={setOpenItem}
          />
        ))}

      {view === "kanban" &&
        (activeKanbanCol ? (
          <KanbanView api={api} items={visible} column={activeKanbanCol} onOpenItem={setOpenItem} />
        ) : (
          <p className="text-sm text-slate-500">Add a Status or Priority column to use the Kanban view.</p>
        ))}

      {current && (
        <ItemPanel item={current} api={api} onClose={() => setOpenItem(null)} onUpdatesChanged={loadCounts} />
      )}
    </div>
  );
}

function ViewBtn({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1 rounded px-2.5 py-1 text-sm ${
        active ? "bg-indigo-50 font-medium text-indigo-700" : "text-slate-600 hover:bg-slate-50"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
