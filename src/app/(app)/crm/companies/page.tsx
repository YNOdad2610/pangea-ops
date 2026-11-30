"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { Avatar, useTeam } from "@/lib/team";
import { formatMoney } from "@/lib/defaults";
import { Modal } from "@/components/crm/shared";
import type { Company, Deal, Stage } from "@/lib/types";

export default function CompaniesPage() {
  const router = useRouter();
  const { byId } = useTeam();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [deals, setDeals] = useState<Pick<Deal, "company_id" | "value" | "stage_id">[]>([]);
  const [contactCounts, setContactCounts] = useState<Record<string, number>>({});
  const [stages, setStages] = useState<Stage[]>([]);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const sb = supabase();
    sb.from("companies").select("*").order("name").then(({ data }) => setCompanies((data as Company[]) ?? []));
    sb.from("deals").select("company_id,value,stage_id").then(({ data }) => setDeals(data ?? []));
    sb.from("pipeline_stages").select("*").then(({ data }) => setStages((data as Stage[]) ?? []));
    sb.from("contacts")
      .select("company_id")
      .then(({ data }) => {
        const c: Record<string, number> = {};
        (data ?? []).forEach((r: { company_id: string | null }) => r.company_id && (c[r.company_id] = (c[r.company_id] ?? 0) + 1));
        setContactCounts(c);
      });
  }, []);

  const openStage = (sid: string) => {
    const s = stages.find((x) => x.id === sid);
    return s && !s.is_won && !s.is_lost;
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies.filter(
      (c) => !q || [c.name, c.domain, c.industry].some((f) => f?.toLowerCase().includes(q))
    );
  }, [companies, query]);

  return (
    <div className="p-3 sm:p-6">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Companies</h1>
          <p className="text-sm text-slate-500">{companies.length} companies</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-2 top-2 text-slate-400" />
            <input className="input w-56 pl-7" placeholder="Search companies" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus size={14} /> New company
          </button>
        </div>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Domain</th>
              <th className="px-4 py-2">Industry</th>
              <th className="px-4 py-2">Contacts</th>
              <th className="px-4 py-2 text-right">Open pipeline</th>
              <th className="px-4 py-2">Owner</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((c) => {
              const open = deals.filter((d) => d.company_id === c.id && openStage(d.stage_id));
              return (
                <tr key={c.id} className="cursor-pointer hover:bg-slate-50" onClick={() => router.push(`/crm/companies/${c.id}`)}>
                  <td className="px-4 py-2 font-medium">{c.name}</td>
                  <td className="px-4 py-2 text-slate-500">{c.domain}</td>
                  <td className="px-4 py-2 text-slate-500">{c.industry}</td>
                  <td className="px-4 py-2">{contactCounts[c.id] ?? 0}</td>
                  <td className="px-4 py-2 text-right">
                    {open.length ? `${formatMoney(open.reduce((s, d) => s + Number(d.value), 0))} (${open.length})` : "—"}
                  </td>
                  <td className="px-4 py-2">
                    <Avatar profile={c.owner_id ? byId[c.owner_id] : null} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {visible.length === 0 && <p className="p-8 text-center text-sm text-slate-400">No companies yet.</p>}
      </div>

      {creating && <NewCompany onClose={() => setCreating(false)} onCreated={(id) => router.push(`/crm/companies/${id}`)} />}
    </div>
  );
}

function NewCompany({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [f, setF] = useState({ name: "", domain: "", industry: "", size: "" });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { data, error } = await supabase()
      .from("companies")
      .insert({
        name: f.name.trim(),
        domain: f.domain.trim() || null,
        industry: f.industry.trim() || null,
        size: f.size || null,
      })
      .select("id")
      .single();
    if (error) return alert(error.message);
    onCreated(data.id);
  }
  return (
    <Modal title="New company" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Name</label>
          <input autoFocus required className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Domain</label>
            <input className="input" placeholder="acme.com" value={f.domain} onChange={(e) => setF({ ...f, domain: e.target.value })} />
          </div>
          <div>
            <label className="label">Industry</label>
            <input className="input" value={f.industry} onChange={(e) => setF({ ...f, industry: e.target.value })} />
          </div>
          <div>
            <label className="label">Size</label>
            <select className="input" value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })}>
              <option value="">—</option>
              {COMPANY_SIZES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary">Create</button>
        </div>
      </form>
    </Modal>
  );
}

const COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"];
