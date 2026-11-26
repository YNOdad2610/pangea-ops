"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, Pencil, Tag, Trash2 } from "lucide-react";
import Popover from "@/components/ui/Popover";
import { LabelEditor } from "./Cell";
import type { BoardColumn } from "@/lib/types";
import type { BoardApi } from "./useBoard";

export default function ColumnHeader({ column, api }: { column: BoardColumn; api: BoardApi }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"menu" | "rename" | "labels">("menu");
  const [name, setName] = useState(column.name);
  const hasLabels = column.type === "status" || column.type === "priority";

  const close = () => {
    setOpen(false);
    setMode("menu");
  };

  return (
    <div className="group relative flex h-full items-center justify-center px-2" style={{ width: column.width }}>
      <span className="truncate text-xs font-medium text-slate-500">{column.name}</span>
      <button
        className="absolute right-1 rounded p-0.5 text-slate-400 opacity-0 hover:bg-slate-200 group-hover:opacity-100"
        onClick={() => {
          setName(column.name);
          setOpen(true);
        }}
      >
        <ChevronDown size={14} />
      </button>
      <Popover open={open} onClose={close} align="right" className="w-56">
        {mode === "menu" && (
          <div className="text-sm">
            <MenuBtn icon={<Pencil size={14} />} onClick={() => setMode("rename")}>
              Rename
            </MenuBtn>
            {hasLabels && (
              <MenuBtn icon={<Tag size={14} />} onClick={() => setMode("labels")}>
                Edit labels
              </MenuBtn>
            )}
            <MenuBtn icon={<ArrowLeft size={14} />} onClick={() => (api.moveColumn(column.id, -1), close())}>
              Move left
            </MenuBtn>
            <MenuBtn icon={<ArrowRight size={14} />} onClick={() => (api.moveColumn(column.id, 1), close())}>
              Move right
            </MenuBtn>
            <div className="px-2 py-1.5">
              <label className="text-xs text-slate-500">Width</label>
              <input
                type="range"
                min={80}
                max={400}
                defaultValue={column.width}
                className="w-full accent-indigo-600"
                onMouseUp={(e) => api.updateColumn(column.id, { width: Number((e.target as HTMLInputElement).value) })}
              />
            </div>
            <MenuBtn
              danger
              icon={<Trash2 size={14} />}
              onClick={() => {
                if (confirm(`Delete column "${column.name}"? Values in it will be hidden.`)) api.deleteColumn(column.id);
                close();
              }}
            >
              Delete column
            </MenuBtn>
          </div>
        )}
        {mode === "rename" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) api.updateColumn(column.id, { name: name.trim() });
              close();
            }}
          >
            <input autoFocus className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </form>
        )}
        {mode === "labels" && (
          <LabelEditor
            labels={column.settings.labels ?? []}
            onSave={(labels) => {
              api.setColumnLabels(column.id, labels);
              close();
            }}
          />
        )}
      </Popover>
    </div>
  );
}

export function MenuBtn({
  icon,
  children,
  onClick,
  danger,
}: {
  icon?: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-slate-50 ${
        danger ? "text-red-600" : "text-slate-700"
      }`}
      onClick={onClick}
    >
      {icon}
      {children}
    </button>
  );
}
