"use client";

import { useEffect, useState } from "react";
import {
  ArrowRightLeft,
  ChevronDown,
  ChevronRight,
  Copy,
  FolderInput,
  MessageSquare,
  MoreHorizontal,
  Palette,
  Plus,
  Trash2,
} from "lucide-react";
import Popover from "@/components/ui/Popover";
import Cell from "./Cell";
import ColumnHeader, { MenuBtn } from "./ColumnHeader";
import MoveToBoardDialog from "./MoveToBoardDialog";
import { COLUMN_TYPES, GROUP_COLORS } from "@/lib/defaults";
import type { BoardColumn, BoardGroup, Item } from "@/lib/types";
import type { BoardApi } from "./useBoard";

const NAME_W = 340;

export default function GroupTable({
  group,
  items,
  api,
  updateCounts,
  onOpenItem,
}: {
  group: BoardGroup;
  items: Item[];
  api: BoardApi;
  updateCounts: Record<string, number>;
  onOpenItem: (id: string) => void;
}) {
  const { columns } = api;
  const [menu, setMenu] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [newItem, setNewItem] = useState("");

  const rowWidth = NAME_W + columns.reduce((s, c) => s + c.width, 0) + 48;

  return (
    <section className="mb-8">
      {/* Group header */}
      <div className="group/g relative mb-1 flex items-center gap-2">
        <button onClick={() => api.updateGroup(group.id, { collapsed: !group.collapsed })} style={{ color: group.color }}>
          {group.collapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
        </button>
        {renaming ? (
          <input
            autoFocus
            className="input w-64 py-0.5 font-semibold"
            defaultValue={group.name}
            style={{ color: group.color }}
            onBlur={(e) => {
              setRenaming(false);
              if (e.target.value.trim()) api.updateGroup(group.id, { name: e.target.value.trim() });
            }}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
        ) : (
          <h3
            className="cursor-text text-base font-semibold"
            style={{ color: group.color }}
            onClick={() => setRenaming(true)}
          >
            {group.name}
          </h3>
        )}
        <span className="text-xs text-slate-400">
          {items.length} item{items.length === 1 ? "" : "s"}
        </span>
        <div className="relative">
          <button
            className="rounded p-1 text-slate-400 opacity-0 hover:bg-slate-200 group-hover/g:opacity-100"
            onClick={() => setMenu(true)}
          >
            <MoreHorizontal size={16} />
          </button>
          <Popover open={menu} onClose={() => setMenu(false)} className="w-52">
            <div className="mb-1 flex items-center gap-1 px-2 py-1 text-xs text-slate-500">
              <Palette size={12} /> Color
            </div>
            <div className="mb-2 flex flex-wrap gap-1 px-2">
              {GROUP_COLORS.map((c) => (
                <button
                  key={c}
                  className="h-5 w-5 rounded"
                  style={{ background: c }}
                  onClick={() => api.updateGroup(group.id, { color: c })}
                />
              ))}
            </div>
            <MenuBtn
              danger
              icon={<Trash2 size={14} />}
              onClick={() => {
                setMenu(false);
                if (confirm(`Delete group "${group.name}" and its ${items.length} items?`)) api.deleteGroup(group.id);
              }}
            >
              Delete group
            </MenuBtn>
          </Popover>
        </div>
      </div>

      {!group.collapsed && (
        <div className="overflow-x-auto pb-2">
          <div style={{ width: rowWidth }} className="rounded-md bg-white shadow-sm">
            {/* Column headers */}
            <div className="flex h-9 border-b border-slate-200">
              <div
                className="sticky left-0 z-10 flex items-center border-l-[6px] bg-white pl-3 text-xs font-medium text-slate-500"
                style={{ width: NAME_W, borderLeftColor: group.color }}
              >
                Item
              </div>
              {columns.map((c) => (
                <div key={c.id} className="border-l border-slate-200">
                  <ColumnHeader column={c} api={api} />
                </div>
              ))}
              <AddColumn api={api} />
            </div>

            {/* Rows */}
            {items.map((item) => (
              <Row
                key={item.id}
                item={item}
                group={group}
                columns={columns}
                api={api}
                updates={updateCounts[item.id] ?? 0}
                onOpen={() => onOpenItem(item.id)}
              />
            ))}

            {/* Add item */}
            <div className="flex h-9 border-b border-slate-100">
              <div
                className="sticky left-0 z-10 flex items-center border-l-[6px] bg-white pl-3"
                style={{ width: NAME_W, borderLeftColor: `${group.color}66` }}
              >
                <input
                  className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                  placeholder="+ Add item"
                  value={newItem}
                  onChange={(e) => setNewItem(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newItem.trim()) {
                      api.addItem(group.id, newItem.trim());
                      setNewItem("");
                    }
                  }}
                  onBlur={() => {
                    if (newItem.trim()) {
                      api.addItem(group.id, newItem.trim());
                      setNewItem("");
                    }
                  }}
                />
              </div>
            </div>

            {/* Summary */}
            <div className="flex h-9">
              <div className="sticky left-0 z-10 bg-white" style={{ width: NAME_W }} />
              {columns.map((c) => (
                <div key={c.id} className="flex items-center px-2" style={{ width: c.width }}>
                  <Summary column={c} items={items} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Row({
  item,
  group,
  columns,
  api,
  updates,
  onOpen,
}: {
  item: Item;
  group: BoardGroup;
  columns: BoardColumn[];
  api: BoardApi;
  updates: number;
  onOpen: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [boardMove, setBoardMove] = useState(false);
  const [name, setName] = useState(item.name);
  const [editing, setEditing] = useState(false);
  // keep in sync with realtime updates when not editing
  useEffect(() => {
    if (!editing) setName(item.name);
  }, [item.name, editing]);

  return (
    <div className="group/r flex h-9 border-b border-slate-100 hover:bg-slate-50">
      <div
        className="sticky left-0 z-10 flex items-center gap-1 border-l-[6px] bg-white pl-1 group-hover/r:bg-slate-50"
        style={{ width: NAME_W, borderLeftColor: group.color }}
      >
        <div className="relative">
          <button
            className="rounded p-0.5 text-slate-400 opacity-0 hover:bg-slate-200 group-hover/r:opacity-100"
            onClick={() => setMenu(true)}
          >
            <MoreHorizontal size={14} />
          </button>
          <Popover
            open={menu}
            onClose={() => {
              setMenu(false);
              setMoveOpen(false);
            }}
            className="w-52"
          >
            {!moveOpen ? (
              <>
                <MenuBtn icon={<MessageSquare size={14} />} onClick={() => (setMenu(false), onOpen())}>
                  Open item
                </MenuBtn>
                <MenuBtn icon={<FolderInput size={14} />} onClick={() => setMoveOpen(true)}>
                  Move to group
                </MenuBtn>
                <MenuBtn icon={<ArrowRightLeft size={14} />} onClick={() => (setMenu(false), setBoardMove(true))}>
                  Move to board…
                </MenuBtn>
                <MenuBtn icon={<Copy size={14} />} onClick={() => (setMenu(false), api.duplicateItem(item.id))}>
                  Duplicate
                </MenuBtn>
                <MenuBtn
                  danger
                  icon={<Trash2 size={14} />}
                  onClick={() => {
                    setMenu(false);
                    if (confirm(`Delete "${item.name}"?`)) api.deleteItem(item.id);
                  }}
                >
                  Delete
                </MenuBtn>
              </>
            ) : (
              api.groups
                .filter((g) => g.id !== item.group_id)
                .map((g) => (
                  <MenuBtn
                    key={g.id}
                    icon={<span className="h-3 w-3 rounded-sm" style={{ background: g.color }} />}
                    onClick={() => {
                      setMenu(false);
                      setMoveOpen(false);
                      api.updateItem(item.id, { group_id: g.id, position: Date.now() / 1e6 });
                    }}
                  >
                    {g.name}
                  </MenuBtn>
                ))
            )}
          </Popover>
          {boardMove && <MoveToBoardDialog item={item} api={api} onClose={() => setBoardMove(false)} />}
        </div>
        <input
          className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-indigo-400"
          value={name}
          onFocus={() => setEditing(true)}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            setEditing(false);
            if (name.trim() && name !== item.name) api.updateItem(item.id, { name: name.trim() });
          }}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
        <button
          title="Open updates"
          className={`mr-2 flex items-center gap-0.5 rounded px-1 py-0.5 text-xs ${
            updates ? "text-indigo-600" : "text-slate-300 opacity-0 group-hover/r:opacity-100"
          } hover:bg-slate-200`}
          onClick={onOpen}
        >
          <MessageSquare size={14} />
          {updates > 0 && updates}
        </button>
      </div>
      {columns.map((c) => (
        <div key={c.id} className="border-l border-slate-100" style={{ width: c.width }}>
          <Cell
            column={c}
            value={item.values[c.id] ?? null}
            onChange={(v) => api.setValue(item.id, c.id, v)}
            onLabelsChange={(labels) => api.setColumnLabels(c.id, labels)}
          />
        </div>
      ))}
    </div>
  );
}

function AddColumn({ api }: { api: BoardApi }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative flex w-12 items-center justify-center border-l border-slate-200">
      <button className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={() => setOpen(true)}>
        <Plus size={16} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} align="right" className="w-48">
        <div className="px-2 pb-1 text-xs text-slate-500">Add column</div>
        {COLUMN_TYPES.map((t) => (
          <MenuBtn
            key={t.type}
            onClick={() => {
              setOpen(false);
              api.addColumn(t.type, t.label);
            }}
          >
            {t.label}
          </MenuBtn>
        ))}
      </Popover>
    </div>
  );
}

function Summary({ column, items }: { column: BoardColumn; items: Item[] }) {
  if ((column.type === "status" || column.type === "priority") && items.length) {
    const labels = column.settings.labels ?? [];
    const counts = labels.map((l) => ({ ...l, n: items.filter((i) => i.values[column.id] === l.id).length }));
    const empty = items.length - counts.reduce((s, c) => s + c.n, 0);
    return (
      <div className="flex h-5 w-full overflow-hidden rounded-sm" title={counts.map((c) => `${c.label}: ${c.n}`).join("\n")}>
        {counts
          .filter((c) => c.n)
          .map((c) => (
            <div key={c.id} style={{ background: c.color, width: `${(c.n / items.length) * 100}%` }} />
          ))}
        {empty > 0 && <div className="bg-slate-200" style={{ width: `${(empty / items.length) * 100}%` }} />}
      </div>
    );
  }
  if (column.type === "number") {
    const sum = items.reduce((s, i) => s + (Number(i.values[column.id]) || 0), 0);
    return <div className="w-full text-right text-xs font-medium text-slate-600">{sum.toLocaleString()} sum</div>;
  }
  if (column.type === "checkbox") {
    const n = items.filter((i) => i.values[column.id]).length;
    return (
      <div className="w-full text-center text-xs text-slate-500">
        {n}/{items.length}
      </div>
    );
  }
  return null;
}
