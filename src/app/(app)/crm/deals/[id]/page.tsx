"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ListTodo, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { formatMoney } from "@/lib/defaults";
import { Activities, Field, Modal, useOwnerOptions } from "@/components/crm/shared";
import type { Board, BoardColumn, BoardGroup, Company, Contact, Deal, Item, Stage } from "@/lib/types";

export default function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const owners = useOwnerOptions();
  const [deal, setDeal] = useState<Deal | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [companies, setCompanies] = useState<Pick<Company, "id" | "name">[]>([]);
  const [contacts, setContacts] = useState<Pick<Contact, "id" | "first_name" | "last_name" | "company_id">[]>([]);
  const [tasks, setTasks] = useState<(Item & { boards: Pick<Board, "id" | "name"> | null })[]>([]);
  const [taskCols, setTaskCols] = useState<BoardColumn[]>([]);
  const [linking, setLinking] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const sb = supabase();
    sb.from("deals")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => (data ? setDeal(data as Deal) : setNotFound(true)));
    sb.from("pipeline_stages").select("*").order("position").then(({ data }) => setStages((data as Stage[]) ?? []));
    sb.from("companies").select("id,name").order("name").then(({ data }) => setCompanies(data ?? []));
    sb.from("contacts").select("id,first_name,last_name,company_id").order("first_name").then(({ data }) => setContacts(data ?? []));
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function loadTasks() {
    const sb = supabase();
    const { data } = await sb.from("items").select("*, boards(id,name)").eq("deal_id", id).order("created_at");
    const list = (data ?? []) as (Item & { boards: Pick<Board, "id" | "name"> | null })[];
    setTasks(list);
    const boardIds = [...new Set(list.map((t) => t.board_id))];
    if (boardIds.length) {
      const { data: cols } = await sb.from("board_columns").select("*").in("board_id", boardIds).eq("type", "status");
      setTaskCols((cols as BoardColumn[]) ?? []);
    }
  }

  async function save(patch: Partial<Deal>) {
    setDeal((d) => (d ? { ...d, ...patch } : d));
    const { error } = await supabase().from("deals").update(patch).eq("id", id);
    if (error) alert(error.message);
  }

  if (notFound) return <div className="p-8 text-slate-500">Deal not found.</div>;
  if (!deal) return <div className="p-8 text-slate-400">Loading…</div>;
  const stage = stages.find((s) => s.id === deal.stage_id);

  return (
    <div className="mx-auto max-w-6xl p-3 sm:p-6">
      <Link href="/crm/deals" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-indigo-600">
        <ArrowLeft size={14} /> Deals
      </Link>
      <div className="mb-5 flex items-center gap-3">
        <input
          key={deal.name}
          className="flex-1 bg-transparent text-2xl font-semibold outline-none"
          defaultValue={deal.name}
          onBlur={(e) => e.target.value.trim() && save({ name: e.target.value.trim() })}
        />
        <span className="text-xl font-semibold text-slate-700">{formatMoney(Number(deal.value), deal.currency)}</span>
        <button
          className="btn btn-ghost text-red-600"
          onClick={async () => {
            if (!confirm("Delete this deal and its activity?")) return;
            await supabase().from("deals").delete().eq("id", id);
            router.push("/crm/deals");
          }}
        >
          <Trash2 size={16} />
        </button>
      </div>

      {/* Stage stepper */}
      <div className="mb-6 flex overflow-hidden rounded-md">
        {stages.map((s) => {
          const active = s.id === deal.stage_id;
          const passed = stage && s.position < stage.position && !s.is_lost;
          return (
            <button
              key={s.id}
              onClick={() => save({ stage_id: s.id })}
              className="flex-1 py-2 text-xs font-medium transition"
              style={{
                background: active ? s.color : passed ? `${s.color}55` : "#e2e8f0",
                color: active ? "white" : "#334155",
              }}
            >
              {s.name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card space-y-3 p-5">
          <Field
            label="Company"
            type="select"
            value={deal.company_id}
            options={companies.map((c) => ({ value: c.id, label: c.name }))}
            onSave={(v) => save({ company_id: v })}
          />
          {deal.company_id && (
            <Link href={`/crm/companies/${deal.company_id}`} className="block text-xs text-indigo-600 hover:underline">
              Open company →
            </Link>
          )}
          <Field
            label="Contact"
            type="select"
            value={deal.contact_id}
            options={contacts
              .filter((c) => !deal.company_id || c.company_id === deal.company_id)
              .map((c) => ({ value: c.id, label: `${c.first_name} ${c.last_name ?? ""}` }))}
            onSave={(v) => save({ contact_id: v })}
          />
          <div className="grid grid-cols-3 gap-2">
            <Field label="Currency" value={deal.currency} onSave={(v) => save({ currency: (v ?? "USD").toUpperCase() })} />
            <div className="col-span-2">
              <Field label="Value" type="number" value={deal.value} onSave={(v) => save({ value: Number(v) || 0 })} />
            </div>
          </div>
          <Field label="Expected close" type="date" value={deal.expected_close} onSave={(v) => save({ expected_close: v })} />
          <Field label="Owner" type="select" value={deal.owner_id} options={owners} onSave={(v) => save({ owner_id: v })} />
          <Field label="Notes" type="textarea" value={deal.notes} onSave={(v) => save({ notes: v })} />
        </div>

        <div className="space-y-6 lg:col-span-2">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 font-medium">
                <ListTodo size={16} /> Linked board items
              </h2>
              <button className="btn btn-ghost" onClick={() => setLinking(true)}>
                <Plus size={14} /> Create task on a board
              </button>
            </div>
            <div className="card divide-y divide-slate-100">
              {tasks.map((t) => {
                const col = taskCols.find((c) => c.board_id === t.board_id);
                const label = col?.settings.labels?.find((l) => l.id === t.values[col.id]);
                return (
                  <Link key={t.id} href={`/boards/${t.board_id}`} className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-slate-50">
                    <span className="flex-1">{t.name}</span>
                    <span className="text-xs text-slate-400">{t.boards?.name}</span>
                    {label && (
                      <span className="rounded px-2 py-0.5 text-xs text-white" style={{ background: label.color }}>
                        {label.label}
                      </span>
                    )}
                  </Link>
                );
              })}
              {tasks.length === 0 && <p className="p-4 text-sm text-slate-400">No board items linked to this deal.</p>}
            </div>
          </section>
          <section>
            <h2 className="mb-2 font-medium">Activity</h2>
            <Activities scope={{ deal_id: deal.id }} />
          </section>
        </div>
      </div>

      {linking && (
        <CreateTaskModal
          dealId={deal.id}
          dealName={deal.name}
          onClose={() => setLinking(false)}
          onDone={() => {
            setLinking(false);
            loadTasks();
          }}
        />
      )}
    </div>
  );
}

function CreateTaskModal({
  dealId,
  dealName,
  onClose,
  onDone,
}: {
  dealId: string;
  dealName: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [boards, setBoards] = useState<Board[]>([]);
  const [groups, setGroups] = useState<BoardGroup[]>([]);
  const [boardId, setBoardId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [name, setName] = useState(`Follow up: ${dealName}`);

  useEffect(() => {
    supabase()
      .from("boards")
      .select("*")
      .order("position")
      .then(({ data }) => {
        setBoards((data as Board[]) ?? []);
        if (data?.[0]) setBoardId(data[0].id);
      });
  }, []);

  useEffect(() => {
    if (!boardId) return;
    supabase()
      .from("board_groups")
      .select("*")
      .eq("board_id", boardId)
      .order("position")
      .then(({ data }) => {
        setGroups((data as BoardGroup[]) ?? []);
        setGroupId(data?.[0]?.id ?? "");
      });
  }, [boardId]);

  async function create() {
    const { error } = await supabase()
      .from("items")
      .insert({ board_id: boardId, group_id: groupId, name, deal_id: dealId, position: Date.now() / 1e6 });
    if (error) return alert(error.message);
    onDone();
  }

  return (
    <Modal title="Create task on a board" onClose={onClose}>
      {boards.length === 0 ? (
        <p className="text-sm text-slate-500">
          Create a board first in <Link href="/boards" className="text-indigo-600">Boards</Link>.
        </p>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="label">Task</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Board</label>
              <select className="input" value={boardId} onChange={(e) => setBoardId(e.target.value)}>
                {boards.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.icon} {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Group</label>
              <select className="input" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={create} disabled={!groupId || !name.trim()}>
              Create
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
