"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, MessageSquare } from "lucide-react";
import Cell from "./Cell";
import type { BoardColumn, BoardGroup, Item } from "@/lib/types";
import type { BoardApi } from "./useBoard";

/** Phone layout for a group: one card per item, fields stacked, same inline editing as the table. */
export default function GroupCards({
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
  const [newItem, setNewItem] = useState("");
  const compact = api.columns.filter((c) => c.type !== "text" && c.type !== "link");
  const wide = api.columns.filter((c) => c.type === "text" || c.type === "link");

  const add = () => {
    if (newItem.trim()) {
      api.addItem(group.id, newItem.trim());
      setNewItem("");
    }
  };

  return (
    <section className="mb-6">
      <button
        className="mb-2 flex w-full items-center gap-1.5 text-left"
        style={{ color: group.color }}
        onClick={() => api.updateGroup(group.id, { collapsed: !group.collapsed })}
      >
        {group.collapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
        <span className="flex-1 truncate text-base font-semibold">{group.name}</span>
        <span className="text-xs text-slate-400">{items.length}</span>
      </button>

      {!group.collapsed && (
        <div className="space-y-2">
          {items.map((item) => (
            <Card
              key={item.id}
              item={item}
              group={group}
              compact={compact}
              wide={wide}
              api={api}
              updates={updateCounts[item.id] ?? 0}
              onOpen={() => onOpenItem(item.id)}
            />
          ))}
          <div className="rounded-lg border border-dashed border-slate-300 bg-white" style={{ borderLeft: `4px solid ${group.color}66` }}>
            <input
              className="w-full bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-slate-400"
              placeholder="+ Add item"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add()}
              onBlur={add}
            />
          </div>
        </div>
      )}
    </section>
  );
}

function Card({
  item,
  group,
  compact,
  wide,
  api,
  updates,
  onOpen,
}: {
  item: Item;
  group: BoardGroup;
  compact: BoardColumn[];
  wide: BoardColumn[];
  api: BoardApi;
  updates: number;
  onOpen: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-lg bg-white shadow-sm" style={{ borderLeft: `4px solid ${group.color}` }}>
      <button className="flex w-full items-start gap-2 px-3 pb-2 pt-2.5 text-left" onClick={onOpen}>
        <span className="flex-1 text-[15px] font-medium leading-snug text-slate-800">{item.name}</span>
        <span className={`mt-0.5 flex items-center gap-0.5 text-xs ${updates ? "text-indigo-600" : "text-slate-300"}`}>
          <MessageSquare size={14} />
          {updates > 0 && updates}
        </span>
      </button>
      {compact.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 px-3 pb-2">
          {compact.map((c) => (
            <div key={c.id} className="min-w-0">
              <div className="mb-0.5 truncate text-[11px] uppercase tracking-wide text-slate-400">{c.name}</div>
              <div className="h-8 overflow-hidden rounded border border-slate-200">
                <Cell
                  column={c}
                  value={item.values[c.id] ?? null}
                  onChange={(v) => api.setValue(item.id, c.id, v)}
                  onLabelsChange={(l) => api.setColumnLabels(c.id, l)}
                />
              </div>
            </div>
          ))}
        </div>
      )}
      {wide.map((c) => (
        <div key={c.id} className="px-3 pb-2">
          <div className="mb-0.5 text-[11px] uppercase tracking-wide text-slate-400">{c.name}</div>
          <div className="h-8 overflow-hidden rounded border border-slate-200">
            <Cell
              column={c}
              value={item.values[c.id] ?? null}
              onChange={(v) => api.setValue(item.id, c.id, v)}
              onLabelsChange={(l) => api.setColumnLabels(c.id, l)}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
