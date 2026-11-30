"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { formatMoney } from "@/lib/defaults";
import { Activities, Field, useOwnerOptions } from "@/components/crm/shared";
import DealForm from "@/components/crm/DealForm";
import type { Company, Contact, Deal, Stage } from "@/lib/types";

export default function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const owners = useOwnerOptions();
  const [company, setCompany] = useState<Company | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [newDeal, setNewDeal] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const sb = supabase();
    sb.from("companies").select("*").eq("id", id).maybeSingle().then(({ data }) => (data ? setCompany(data as Company) : setMissing(true)));
    sb.from("contacts").select("*").eq("company_id", id).order("first_name").then(({ data }) => setContacts((data as Contact[]) ?? []));
    sb.from("deals").select("*").eq("company_id", id).order("created_at", { ascending: false }).then(({ data }) => setDeals((data as Deal[]) ?? []));
    sb.from("pipeline_stages").select("*").order("position").then(({ data }) => setStages((data as Stage[]) ?? []));
  }, [id]);

  async function save(patch: Partial<Company>) {
    setCompany((c) => (c ? { ...c, ...patch } : c));
    const { error } = await supabase().from("companies").update(patch).eq("id", id);
    if (error) alert(error.message);
  }

  async function addContact() {
    const first = prompt("Contact first name");
    if (!first?.trim()) return;
    const { data, error } = await supabase().from("contacts").insert({ first_name: first.trim(), company_id: id }).select().single();
    if (error) return alert(error.message);
    router.push(`/crm/contacts/${data.id}`);
  }

  if (missing) return <div className="p-8 text-slate-500">Company not found.</div>;
  if (!company) return <div className="p-8 text-slate-400">Loading…</div>;

  // Show activities logged on the company, its contacts, and its deals
  const related = [
    ...contacts.map((c) => `contact_id.eq.${c.id}`),
    ...deals.map((d) => `deal_id.eq.${d.id}`),
  ].join(",");

  return (
    <div className="mx-auto max-w-6xl p-3 sm:p-6">
      <Link href="/crm/companies" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-indigo-600">
        <ArrowLeft size={14} /> Companies
      </Link>
      <div className="mb-5 flex items-center gap-3">
        <input
          key={company.name}
          className="flex-1 bg-transparent text-2xl font-semibold outline-none"
          defaultValue={company.name}
          onBlur={(e) => e.target.value.trim() && save({ name: e.target.value.trim() })}
        />
        <button
          className="btn btn-ghost text-red-600"
          onClick={async () => {
            if (!confirm("Delete this company? Contacts and deals are kept but unlinked.")) return;
            await supabase().from("companies").delete().eq("id", id);
            router.push("/crm/companies");
          }}
        >
          <Trash2 size={16} />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card space-y-3 p-5">
          <Field label="Domain" value={company.domain} onSave={(v) => save({ domain: v })} />
          <Field label="Industry" value={company.industry} onSave={(v) => save({ industry: v })} />
          <Field
            label="Size"
            type="select"
            value={company.size}
            options={["1-10", "11-50", "51-200", "201-1000", "1000+"].map((s) => ({ value: s, label: s }))}
            onSave={(v) => save({ size: v })}
          />
          <Field label="Owner" type="select" value={company.owner_id} options={owners} onSave={(v) => save({ owner_id: v })} />
          <Field label="Notes" type="textarea" value={company.notes} onSave={(v) => save({ notes: v })} />
        </div>
        <div className="space-y-6 lg:col-span-2">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-medium">Deals ({deals.length})</h2>
              <button className="btn btn-ghost" onClick={() => setNewDeal(true)}>
                <Plus size={14} /> New deal
              </button>
            </div>
            <div className="card divide-y divide-slate-100">
              {deals.map((d) => {
                const s = stages.find((x) => x.id === d.stage_id);
                return (
                  <Link key={d.id} href={`/crm/deals/${d.id}`} className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-slate-50">
                    <span className="flex-1 font-medium">{d.name}</span>
                    <span>{formatMoney(Number(d.value), d.currency)}</span>
                    <span className="rounded px-2 py-0.5 text-xs text-white" style={{ background: s?.color }}>
                      {s?.name}
                    </span>
                  </Link>
                );
              })}
              {deals.length === 0 && <p className="p-4 text-sm text-slate-400">No deals.</p>}
            </div>
          </section>
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-medium">Contacts ({contacts.length})</h2>
              <button className="btn btn-ghost" onClick={addContact}>
                <Plus size={14} /> Add contact
              </button>
            </div>
            <div className="card divide-y divide-slate-100">
              {contacts.map((c) => (
                <Link key={c.id} href={`/crm/contacts/${c.id}`} className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-slate-50">
                  <span className="flex-1 font-medium">
                    {c.first_name} {c.last_name}
                  </span>
                  <span className="text-slate-500">{c.title}</span>
                  <span className="text-slate-400">{c.email}</span>
                </Link>
              ))}
              {contacts.length === 0 && <p className="p-4 text-sm text-slate-400">No contacts.</p>}
            </div>
          </section>
          <section>
            <h2 className="mb-2 font-medium">Activity</h2>
            <Activities scope={{ company_id: company.id }} extraFilter={related || undefined} />
          </section>
        </div>
      </div>
      {newDeal && (
        <DealForm
          stages={stages}
          defaults={{ company_id: id }}
          onClose={() => setNewDeal(false)}
          onCreated={(d) => {
            setDeals((ds) => [d, ...ds]);
            setNewDeal(false);
          }}
        />
      )}
    </div>
  );
}
