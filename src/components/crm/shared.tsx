"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Mail, MessageSquare, Phone, StickyNote, Trash2, Users, CheckSquare } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { Avatar, useTeam } from "@/lib/team";
import type { Activity, ActivityType } from "@/lib/types";

export const ACTIVITY_META: Record<ActivityType, { label: string; icon: React.ReactNode }> = {
  note: { label: "Note", icon: <StickyNote size={14} /> },
  call: { label: "Call", icon: <Phone size={14} /> },
  email: { label: "Email", icon: <Mail size={14} /> },
  meeting: { label: "Meeting", icon: <Users size={14} /> },
  task: { label: "Task", icon: <CheckSquare size={14} /> },
};

type Scope = { deal_id?: string; contact_id?: string; company_id?: string };

/** Activity timeline. Pass `extra` to also show activities attached to related records. */
export function Activities({ scope, extraFilter }: { scope: Scope; extraFilter?: string }) {
  const { byId } = useTeam();
  const [list, setList] = useState<Activity[]>([]);
  const [type, setType] = useState<ActivityType>("note");
  const [body, setBody] = useState("");
  const [due, setDue] = useState("");

  const key = JSON.stringify(scope) + (extraFilter ?? "");
  useEffect(() => {
    const [col, val] = Object.entries(scope)[0];
    let q = supabase().from("activities").select("*");
    q = extraFilter ? q.or(`${col}.eq.${val},${extraFilter}`) : q.eq(col, val);
    q.order("created_at", { ascending: false }).then(({ data }) => setList((data as Activity[]) ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  async function add() {
    if (!body.trim()) return;
    const { data, error } = await supabase()
      .from("activities")
      .insert({ ...scope, type, body: body.trim(), due_at: type === "task" && due ? new Date(due).toISOString() : null })
      .select()
      .single();
    if (error) return alert(error.message);
    setList((l) => [data as Activity, ...l]);
    setBody("");
    setDue("");
  }

  async function toggle(a: Activity) {
    setList((l) => l.map((x) => (x.id === a.id ? { ...x, done: !x.done } : x)));
    await supabase().from("activities").update({ done: !a.done }).eq("id", a.id);
  }

  async function remove(id: string) {
    setList((l) => l.filter((x) => x.id !== id));
    await supabase().from("activities").delete().eq("id", id);
  }

  return (
    <div className="space-y-3">
      <div className="card p-3">
        <div className="mb-2 flex gap-1">
          {(Object.keys(ACTIVITY_META) as ActivityType[]).map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`flex items-center gap-1 rounded px-2 py-1 text-xs ${
                type === t ? "bg-indigo-50 font-medium text-indigo-700" : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              {ACTIVITY_META[t].icon}
              {ACTIVITY_META[t].label}
            </button>
          ))}
        </div>
        <textarea
          className="w-full resize-none text-sm outline-none"
          rows={2}
          placeholder={type === "task" ? "What needs to happen?" : `Log a ${ACTIVITY_META[type].label.toLowerCase()}…`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <div className="flex items-center justify-end gap-2">
          {type === "task" && (
            <input type="datetime-local" className="input w-auto" value={due} onChange={(e) => setDue(e.target.value)} />
          )}
          <button className="btn btn-primary" onClick={add} disabled={!body.trim()}>
            Save
          </button>
        </div>
      </div>
      <ol className="space-y-2">
        {list.map((a) => {
          const author = a.author_id ? byId[a.author_id] : null;
          const overdue = a.type === "task" && !a.done && a.due_at && new Date(a.due_at) < new Date();
          return (
            <li key={a.id} className="card group flex gap-3 p-3">
              <div className="mt-0.5 text-slate-400">
                {a.type === "task" ? (
                  <input type="checkbox" className="accent-indigo-600" checked={a.done} onChange={() => toggle(a)} />
                ) : (
                  ACTIVITY_META[a.type].icon
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className={`whitespace-pre-wrap text-sm ${a.done ? "text-slate-400 line-through" : ""}`}>{a.body}</p>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                  <Avatar profile={author} size={16} />
                  {author?.full_name} · {ACTIVITY_META[a.type].label} · {new Date(a.created_at).toLocaleString()}
                  {a.due_at && (
                    <span className={`flex items-center gap-0.5 ${overdue ? "text-red-600" : ""}`}>
                      <CalendarClock size={12} /> due {new Date(a.due_at).toLocaleString()}
                    </span>
                  )}
                </div>
              </div>
              <button className="text-slate-300 opacity-0 hover:text-red-500 group-hover:opacity-100" onClick={() => remove(a.id)}>
                <Trash2 size={14} />
              </button>
            </li>
          );
        })}
        {list.length === 0 && (
          <li className="flex items-center justify-center gap-2 py-6 text-sm text-slate-400">
            <MessageSquare size={14} /> No activity yet.
          </li>
        )}
      </ol>
    </div>
  );
}

/** Label + inline-editable value used on detail pages. */
export function Field({
  label,
  value,
  onSave,
  type = "text",
  options,
}: {
  label: string;
  value: string | number | null;
  onSave: (v: string | null) => void;
  type?: "text" | "number" | "date" | "email" | "url" | "textarea" | "select";
  options?: { value: string; label: string }[];
}) {
  const v = value == null ? "" : String(value);
  const common = {
    className: "input",
    defaultValue: v,
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.target.value !== v) onSave(e.target.value || null);
    },
  };
  return (
    <div>
      <label className="label">{label}</label>
      {type === "textarea" ? (
        <textarea key={v} rows={4} {...common} />
      ) : type === "select" ? (
        <select className="input" value={v} onChange={(e) => onSave(e.target.value || null)}>
          <option value="">—</option>
          {options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input key={v} type={type} {...common} />
      )}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/30 p-4" onMouseDown={onClose}>
      <div className="card w-full max-w-lg p-6 shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        <h2 className="mb-4 text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function useOwnerOptions() {
  const { team } = useTeam();
  return team.filter((p) => p.is_active).map((p) => ({ value: p.id, label: p.full_name ?? p.email }));
}
