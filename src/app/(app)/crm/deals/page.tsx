"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { Columns3, List, Plus, Search } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { Avatar, useTeam } from "@/lib/team";
import { formatMoney } from "@/lib/defaults";
import DealForm from "@/components/crm/DealForm";
import type { Company, Deal, Stage } from "@/lib/types";

export default function DealsPage() {
  const router = useRouter();
  const { byId, me } = useTeam();
  const [stages, setStages] = useState<Stage[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [companies, setCompanies] = useState<Record<string, Company>>({});
  const [view, setView] = useState<"pipeline" | "list">("pipeline");
  const [query, setQuery] = useState("");
  const [mine, setMine] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const sb = supabase();
    const load = () =>
      Promise.all([
        sb.from("pipeline_stages").select("*").order("position"),
        sb.from("deals").select("*").order("position"),
        sb.from("companies").select("*"),
      ]).then(([s, d, c]) => {
        setStages((s.data as Stage[]) ?? []);
        setDeals((d.data as Deal[]) ?? []);
        setCompanies(Object.fromEntries(((c.data as Company[]) ?? []).map((x) => [x.id, x])));
      });
    load();
    const ch = sb.channel("deals").on("postgres_changes", { event: "*", schema: "public", table: "deals" }, load).subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [reloadKey]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return deals.filter(
      (d) =>
        (!q ||
          d.name.toLowerCase().includes(q) ||
          (d.company_id && companies[d.company_id]?.name.toLowerCase().includes(q))) &&
        (!mine || d.owner_id === me?.id)
    );
  }, [deals, companies, query, mine, me]);

  const open = visible.filter((d) => {
    const s = stages.find((x) => x.id === d.stage_id);
    return s && !s.is_won && !s.is_lost;
  });
  const wonStage = stages.find((s) => s.is_won);

  async function onDragEnd(e: DragEndEvent) {
    if (!e.over) return;
    const id = String(e.active.id);
    const stage_id = String(e.over.id);
    setDeals((ds) => ds.map((d) => (d.id === id ? { ...d, stage_id } : d)));
    const { error } = await supabase().from("deals").update({ stage_id }).eq("id", id);
    if (error) alert(error.message);
  }

  return (
    <div className="flex h-full flex-col p-3 sm:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Deals</h1>
          <p className="text-sm text-slate-500">
            {open.length} open · {formatMoney(open.reduce((s, d) => s + Number(d.value), 0))} in pipeline
            {wonStage && (
              <>
                {" "}
                · {formatMoney(visible.filter((d) => d.stage_id === wonStage.id).reduce((s, d) => s + Number(d.value), 0))}{" "}
                won
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-slate-200 bg-white p-0.5">
            <button
              className={`flex items-center gap-1 rounded px-2.5 py-1 text-sm ${view === "pipeline" ? "bg-indigo-50 text-indigo-700" : "text-slate-600"}`}
              onClick={() => setView("pipeline")}
            >
              <Columns3 size={14} /> Pipeline
            </button>
            <button
              className={`flex items-center gap-1 rounded px-2.5 py-1 text-sm ${view === "list" ? "bg-indigo-50 text-indigo-700" : "text-slate-600"}`}
              onClick={() => setView("list")}
            >
              <List size={14} /> List
            </button>
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-2 top-2 text-slate-400" />
            <input className="input w-48 pl-7" placeholder="Search deals" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <button className={`btn ${mine ? "bg-indigo-50 text-indigo-700" : "btn-ghost"}`} onClick={() => setMine(!mine)}>
            My deals
          </button>
          <button className="btn btn-primary" onClick={() => setCreating(stages[0]?.id ?? "")}>
            <Plus size={14} /> New deal
          </button>
        </div>
      </div>

      {view === "pipeline" ? (
        <DndContext sensors={sensors} onDragEnd={onDragEnd}>
          <div className="flex flex-1 gap-3 overflow-x-auto pb-4">
            {stages.map((s) => {
              const list = visible.filter((d) => d.stage_id === s.id).sort((a, b) => b.position - a.position);
              return (
                <StageLane key={s.id} stage={s} total={list.reduce((t, d) => t + Number(d.value), 0)} count={list.length}>
                  {list.map((d) => (
                    <DealCard
                      key={d.id}
                      deal={d}
                      company={d.company_id ? companies[d.company_id]?.name : undefined}
                      onOpen={() => router.push(`/crm/deals/${d.id}`)}
                    />
                  ))}
                  <button
                    className="w-full rounded-md py-1.5 text-xs text-slate-500 hover:bg-white"
                    onClick={() => setCreating(s.id)}
                  >
                    + Add deal
                  </button>
                </StageLane>
              );
            })}
          </div>
        </DndContext>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">Deal</th>
                <th className="px-4 py-2">Company</th>
                <th className="px-4 py-2">Stage</th>
                <th className="px-4 py-2 text-right">Value</th>
                <th className="px-4 py-2">Close</th>
                <th className="px-4 py-2">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((d) => {
                const s = stages.find((x) => x.id === d.stage_id);
                return (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-medium">
                      <Link href={`/crm/deals/${d.id}`} className="hover:text-indigo-600">
                        {d.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2">
                      {d.company_id && (
                        <Link href={`/crm/companies/${d.company_id}`} className="hover:text-indigo-600">
                          {companies[d.company_id]?.name}
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <span className="rounded px-2 py-0.5 text-xs font-medium text-white" style={{ background: s?.color }}>
                        {s?.name}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right">{formatMoney(Number(d.value), d.currency)}</td>
                    <td className="px-4 py-2">{d.expected_close}</td>
                    <td className="px-4 py-2">
                      <Avatar profile={d.owner_id ? byId[d.owner_id] : null} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visible.length === 0 && <p className="p-8 text-center text-sm text-slate-400">No deals yet.</p>}
        </div>
      )}

      {creating !== null && (
        <DealForm
          stages={stages}
          defaults={{ stage_id: creating }}
          onClose={() => setCreating(null)}
          onCreated={(d) => {
            setDeals((ds) => [...ds, d]);
            setCreating(null);
            setReloadKey((k) => k + 1); // picks up a company created inline
          }}
        />
      )}
    </div>
  );
}

function StageLane({
  stage,
  total,
  count,
  children,
}: {
  stage: Stage;
  total: number;
  count: number;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  return (
    <div ref={setNodeRef} className={`flex w-64 shrink-0 flex-col rounded-lg bg-slate-100 ${isOver ? "ring-2 ring-indigo-400" : ""}`}>
      <div className="border-t-4 px-3 py-2" style={{ borderTopColor: stage.color }}>
        <div className="flex items-center justify-between text-sm font-semibold">
          {stage.name}
          <span className="text-xs font-normal text-slate-500">{count}</span>
        </div>
        <div className="text-xs text-slate-500">{formatMoney(total)}</div>
      </div>
      <div className="flex-1 space-y-2 p-2">{children}</div>
    </div>
  );
}

function DealCard({ deal, company, onOpen }: { deal: Deal; company?: string; onOpen: () => void }) {
  const { byId } = useTeam();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: deal.id });
  const overdue = deal.expected_close && new Date(deal.expected_close + "T23:59:59") < new Date();
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={onOpen}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined }}
      className={`cursor-grab rounded-md bg-white p-3 text-sm shadow-sm hover:shadow ${isDragging ? "z-50 opacity-80 shadow-lg" : ""}`}
    >
      <div className="font-medium">{deal.name}</div>
      {company && <div className="text-xs text-slate-500">{company}</div>}
      <div className="mt-2 flex items-center justify-between">
        <span className="font-semibold text-slate-700">{formatMoney(Number(deal.value), deal.currency)}</span>
        <div className="flex items-center gap-1.5">
          {deal.expected_close && (
            <span className={`text-xs ${overdue ? "text-red-600" : "text-slate-400"}`}>
              {new Date(deal.expected_close + "T00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </span>
          )}
          <Avatar profile={deal.owner_id ? byId[deal.owner_id] : null} size={20} />
        </div>
      </div>
    </div>
  );
}
