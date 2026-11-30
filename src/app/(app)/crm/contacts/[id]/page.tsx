"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Link2, Mail, Phone, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { formatMoney } from "@/lib/defaults";
import { Activities, Field, useOwnerOptions } from "@/components/crm/shared";
import DealForm from "@/components/crm/DealForm";
import type { Company, Contact, Deal, Stage } from "@/lib/types";

export default function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const owners = useOwnerOptions();
  const [c, setC] = useState<Contact | null>(null);
  const [companies, setCompanies] = useState<Pick<Company, "id" | "name">[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [newDeal, setNewDeal] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const sb = supabase();
    sb.from("contacts").select("*").eq("id", id).maybeSingle().then(({ data }) => (data ? setC(data as Contact) : setMissing(true)));
    sb.from("companies").select("id,name").order("name").then(({ data }) => setCompanies(data ?? []));
    sb.from("deals").select("*").eq("contact_id", id).then(({ data }) => setDeals((data as Deal[]) ?? []));
    sb.from("pipeline_stages").select("*").order("position").then(({ data }) => setStages((data as Stage[]) ?? []));
  }, [id]);

  async function save(patch: Partial<Contact>) {
    setC((x) => (x ? { ...x, ...patch } : x));
    const { error } = await supabase().from("contacts").update(patch).eq("id", id);
    if (error) alert(error.message);
  }

  if (missing) return <div className="p-8 text-slate-500">Contact not found.</div>;
  if (!c) return <div className="p-8 text-slate-400">Loading…</div>;

  return (
    <div className="mx-auto max-w-6xl p-3 sm:p-6">
      <Link href="/crm/contacts" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-indigo-600">
        <ArrowLeft size={14} /> Contacts
      </Link>
      <div className="mb-5 flex items-center gap-3">
        <h1 className="flex-1 text-2xl font-semibold">
          {c.first_name} {c.last_name}
          {c.title && <span className="ml-2 text-base font-normal text-slate-500">{c.title}</span>}
        </h1>
        {c.email && (
          <a className="btn btn-ghost" href={`mailto:${c.email}`}>
            <Mail size={16} />
          </a>
        )}
        {c.phone && (
          <a className="btn btn-ghost" href={`tel:${c.phone}`}>
            <Phone size={16} />
          </a>
        )}
        {c.linkedin && (
          <a className="btn btn-ghost" href={/^https?:/.test(c.linkedin) ? c.linkedin : `https://${c.linkedin}`} target="_blank" rel="noreferrer">
            <Link2 size={16} />
          </a>
        )}
        <button
          className="btn btn-ghost text-red-600"
          onClick={async () => {
            if (!confirm("Delete this contact?")) return;
            await supabase().from("contacts").delete().eq("id", id);
            router.push("/crm/contacts");
          }}
        >
          <Trash2 size={16} />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card space-y-3 p-5">
          <div className="grid grid-cols-2 gap-2">
            <Field label="First name" value={c.first_name} onSave={(v) => v && save({ first_name: v })} />
            <Field label="Last name" value={c.last_name} onSave={(v) => save({ last_name: v })} />
          </div>
          <Field label="Title" value={c.title} onSave={(v) => save({ title: v })} />
          <Field
            label="Company"
            type="select"
            value={c.company_id}
            options={companies.map((x) => ({ value: x.id, label: x.name }))}
            onSave={(v) => save({ company_id: v })}
          />
          <Field label="Email" type="email" value={c.email} onSave={(v) => save({ email: v })} />
          <Field label="Phone" value={c.phone} onSave={(v) => save({ phone: v })} />
          <Field label="LinkedIn" type="url" value={c.linkedin} onSave={(v) => save({ linkedin: v })} />
          <Field label="Owner" type="select" value={c.owner_id} options={owners} onSave={(v) => save({ owner_id: v })} />
          <Field label="Notes" type="textarea" value={c.notes} onSave={(v) => save({ notes: v })} />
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
            <h2 className="mb-2 font-medium">Activity</h2>
            <Activities scope={{ contact_id: c.id }} />
          </section>
        </div>
      </div>
      {newDeal && (
        <DealForm
          stages={stages}
          defaults={{ contact_id: id, company_id: c.company_id }}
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
