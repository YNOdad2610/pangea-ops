"use client";

import { useEffect, useState } from "react";
import { Check, ExternalLink, Plus, Trash2, UserPlus } from "lucide-react";
import Popover from "@/components/ui/Popover";
import { Avatar, useTeam } from "@/lib/team";
import { GROUP_COLORS, uid } from "@/lib/defaults";
import type { BoardColumn, CellValue, Label } from "@/lib/types";

type Props = {
  column: BoardColumn;
  value: CellValue;
  onChange: (v: CellValue) => void;
  onLabelsChange: (labels: Label[]) => void;
};

export default function Cell(props: Props) {
  switch (props.column.type) {
    case "status":
    case "priority":
      return <LabelCell {...props} />;
    case "person":
      return <PersonCell {...props} />;
    case "date":
      return <DateCell {...props} />;
    case "number":
      return <TextCell {...props} numeric />;
    case "link":
      return <LinkCell {...props} />;
    case "checkbox":
      return (
        <div className="flex h-full items-center justify-center">
          <input
            type="checkbox"
            className="h-4 w-4 accent-indigo-600"
            checked={!!props.value}
            onChange={(e) => props.onChange(e.target.checked)}
          />
        </div>
      );
    default:
      return <TextCell {...props} />;
  }
}

function TextCell({ value, onChange, numeric }: Props & { numeric?: boolean }) {
  const [draft, setDraft] = useState(value == null ? "" : String(value));
  useEffect(() => setDraft(value == null ? "" : String(value)), [value]);
  const commit = () => {
    const next = numeric ? (draft === "" ? null : Number(draft)) : draft || null;
    if (next !== value) onChange(next);
  };
  return (
    <input
      className={`h-full w-full bg-transparent px-2 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-indigo-400 ${
        numeric ? "text-right" : ""
      }`}
      type={numeric ? "number" : "text"}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

function DateCell({ value, onChange }: Props) {
  const v = typeof value === "string" ? value : "";
  const overdue = v && new Date(v + "T23:59:59") < new Date();
  return (
    <input
      type="date"
      className={`h-full w-full bg-transparent px-2 text-center text-sm outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-400 ${
        overdue ? "text-red-600" : ""
      } ${v ? "" : "text-transparent hover:text-slate-400 focus:text-slate-700"}`}
      value={v}
      onChange={(e) => onChange(e.target.value || null)}
    />
  );
}

function LinkCell({ value, onChange }: Props) {
  const [editing, setEditing] = useState(false);
  const v = typeof value === "string" ? value : "";
  if (editing || !v) {
    return (
      <input
        autoFocus={editing}
        className="h-full w-full bg-transparent px-2 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-indigo-400"
        defaultValue={v}
        placeholder=""
        onFocus={() => setEditing(true)}
        onBlur={(e) => {
          setEditing(false);
          const next = e.target.value.trim();
          if (next !== v) onChange(next || null);
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      />
    );
  }
  const href = /^https?:\/\//.test(v) ? v : `https://${v}`;
  return (
    <div className="group flex h-full items-center gap-1 px-2 text-sm" onClick={() => setEditing(true)}>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="truncate text-indigo-600 hover:underline"
        onClick={(e) => e.stopPropagation()}
      >
        {v.replace(/^https?:\/\//, "")}
      </a>
      <ExternalLink size={12} className="shrink-0 text-slate-400" />
    </div>
  );
}

function LabelCell({ column, value, onChange, onLabelsChange }: Props) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const labels = column.settings.labels ?? [];
  const current = labels.find((l) => l.id === value);

  return (
    <div className="relative h-full">
      <button
        className="flex h-full w-full items-center justify-center px-2 text-sm font-medium text-white transition hover:opacity-90"
        style={{ background: current?.color ?? "#c4c4c4" }}
        onClick={() => setOpen(true)}
      >
        <span className="truncate">{current?.label ?? ""}</span>
      </button>
      <Popover
        open={open}
        onClose={() => {
          setOpen(false);
          setEditing(false);
        }}
        align="center"
        className="w-56"
      >
        {!editing ? (
          <>
            <div className="space-y-1">
              {labels.map((l) => (
                <button
                  key={l.id}
                  className="block w-full rounded px-2 py-1.5 text-center text-sm font-medium text-white hover:opacity-90"
                  style={{ background: l.color }}
                  onClick={() => {
                    onChange(l.id);
                    setOpen(false);
                  }}
                >
                  {l.label}
                </button>
              ))}
              {value && (
                <button
                  className="block w-full rounded border border-dashed border-slate-300 px-2 py-1 text-center text-xs text-slate-500 hover:bg-slate-50"
                  onClick={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                >
                  Clear
                </button>
              )}
            </div>
            <button
              className="mt-2 w-full border-t border-slate-100 pt-2 text-xs text-slate-500 hover:text-indigo-600"
              onClick={() => setEditing(true)}
            >
              Edit labels
            </button>
          </>
        ) : (
          <LabelEditor
            labels={labels}
            onSave={(next) => {
              onLabelsChange(next);
              setEditing(false);
            }}
          />
        )}
      </Popover>
    </div>
  );
}

export function LabelEditor({ labels, onSave }: { labels: Label[]; onSave: (l: Label[]) => void }) {
  const [draft, setDraft] = useState<Label[]>(labels);
  const palette = [...GROUP_COLORS, "#c4c4c4", "#333333", "#00c875", "#e2445c", "#fdab3d", "#401694"];
  return (
    <div className="space-y-2">
      {draft.map((l, i) => (
        <div key={l.id} className="flex items-center gap-1">
          <button
            title="Click to change color"
            className="h-7 w-7 shrink-0 rounded"
            style={{ background: l.color }}
            onClick={() => {
              const next = palette[(palette.indexOf(l.color) + 1) % palette.length];
              setDraft(draft.map((d, j) => (j === i ? { ...d, color: next } : d)));
            }}
          />
          <input
            className="input h-7 py-0"
            value={l.label}
            onChange={(e) => setDraft(draft.map((d, j) => (j === i ? { ...d, label: e.target.value } : d)))}
          />
          <button className="text-slate-400 hover:text-red-500" onClick={() => setDraft(draft.filter((_, j) => j !== i))}>
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      <button
        className="flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-600"
        onClick={() =>
          setDraft([...draft, { id: uid(), label: "New label", color: palette[draft.length % palette.length] }])
        }
      >
        <Plus size={12} /> Add label
      </button>
      <button className="btn btn-primary w-full justify-center" onClick={() => onSave(draft)}>
        Apply
      </button>
    </div>
  );
}

function PersonCell({ value, onChange }: Props) {
  const { team, byId } = useTeam();
  const [open, setOpen] = useState(false);
  const ids = Array.isArray(value) ? value : [];
  const toggle = (id: string) => {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    onChange(next.length ? next : null);
  };
  return (
    <div className="relative h-full">
      <button className="group flex h-full w-full items-center justify-center" onClick={() => setOpen(true)}>
        {ids.length ? (
          <div className="flex -space-x-1.5">
            {ids.slice(0, 3).map((id) => (
              <Avatar key={id} profile={byId[id]} />
            ))}
            {ids.length > 3 && (
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] ring-2 ring-white">
                +{ids.length - 3}
              </span>
            )}
          </div>
        ) : (
          <UserPlus size={16} className="text-slate-300 group-hover:text-slate-500" />
        )}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} align="center" className="w-60">
        <div className="max-h-64 space-y-0.5 overflow-y-auto">
          {team
            .filter((p) => p.is_active)
            .map((p) => (
              <button
                key={p.id}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-slate-50"
                onClick={() => toggle(p.id)}
              >
                <Avatar profile={p} />
                <span className="flex-1 truncate">{p.full_name ?? p.email}</span>
                {ids.includes(p.id) && <Check size={14} className="text-indigo-600" />}
              </button>
            ))}
        </div>
      </Popover>
    </div>
  );
}
