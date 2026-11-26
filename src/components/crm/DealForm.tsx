"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useTeam } from "@/lib/team";
import type { Company, Contact, Deal, Stage } from "@/lib/types";
import { Modal, useOwnerOptions } from "./shared";

export default function DealForm({
  stages,
  defaults,
  onClose,
  onCreated,
}: {
  stages: Stage[];
  defaults?: Partial<Deal>;
  onClose: () => void;
  onCreated: (d: Deal) => void;
}) {
  const { me } = useTeam();
  const owners = useOwnerOptions();
  const [companies, setCompanies] = useState<Pick<Company, "id" | "name">[]>([]);
  const [contacts, setContacts] = useState<Pick<Contact, "id" | "first_name" | "last_name" | "company_id">[]>([]);
  const [form, setForm] = useState({
    name: "",
    company_id: defaults?.company_id ?? "",
    contact_id: defaults?.contact_id ?? "",
    stage_id: defaults?.stage_id ?? stages[0]?.id ?? "",
    value: "",
    currency: "USD",
    expected_close: "",
    owner_id: me?.id ?? "",
  });
  const [newCompany, setNewCompany] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sb = supabase();
    sb.from("companies").select("id,name").order("name").then(({ data }) => setCompanies(data ?? []));
    sb.from("contacts")
      .select("id,first_name,last_name,company_id")
      .order("first_name")
      .then(({ data }) => setContacts(data ?? []));
  }, []);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const sb = supabase();
    let company_id = form.company_id || null;
    if (!company_id && newCompany.trim()) {
      const { data } = await sb.from("companies").insert({ name: newCompany.trim() }).select("id").single();
      company_id = data?.id ?? null;
    }
    const { data, error } = await sb
      .from("deals")
      .insert({
        name: form.name.trim(),
        company_id,
        contact_id: form.contact_id || null,
        stage_id: form.stage_id,
        value: Number(form.value) || 0,
        currency: form.currency,
        expected_close: form.expected_close || null,
        owner_id: form.owner_id || null,
        position: Date.now() / 1e6,
      })
      .select()
      .single();
    setBusy(false);
    if (error) return alert(error.message);
    onCreated(data as Deal);
  }

  const contactOptions = contacts.filter((c) => !form.company_id || c.company_id === form.company_id);

  return (
    <Modal title="New deal" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Deal name</label>
          <input autoFocus required className="input" value={form.name} onChange={(e) => set("name", e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Company</label>
            <select className="input" value={form.company_id} onChange={(e) => set("company_id", e.target.value)}>
              <option value="">— New / none —</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {!form.company_id && (
              <input
                className="input mt-1"
                placeholder="Or type a new company name"
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
              />
            )}
          </div>
          <div>
            <label className="label">Contact</label>
            <select className="input" value={form.contact_id} onChange={(e) => set("contact_id", e.target.value)}>
              <option value="">—</option>
              {contactOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.first_name} {c.last_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Value</label>
            <div className="flex gap-1">
              <select className="input w-20" value={form.currency} onChange={(e) => set("currency", e.target.value)}>
                {["USD", "ILS", "EUR", "GBP", "JPY", "KRW"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input
                className="input"
                type="number"
                min={0}
                value={form.value}
                onChange={(e) => set("value", e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="label">Expected close</label>
            <input
              className="input"
              type="date"
              value={form.expected_close}
              onChange={(e) => set("expected_close", e.target.value)}
            />
          </div>
          <div>
            <label className="label">Stage</label>
            <select className="input" value={form.stage_id} onChange={(e) => set("stage_id", e.target.value)}>
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Owner</label>
            <select className="input" value={form.owner_id} onChange={(e) => set("owner_id", e.target.value)}>
              <option value="">—</option>
              {owners.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={busy || !form.name.trim()}>
            Create deal
          </button>
        </div>
      </form>
    </Modal>
  );
}
