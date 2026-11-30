"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { Avatar, useTeam } from "@/lib/team";
import { Modal } from "@/components/crm/shared";
import type { Company, Contact } from "@/lib/types";

export default function ContactsPage() {
  const router = useRouter();
  const { byId } = useTeam();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [companies, setCompanies] = useState<Pick<Company, "id" | "name">[]>([]);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const sb = supabase();
    sb.from("contacts").select("*").order("first_name").then(({ data }) => setContacts((data as Contact[]) ?? []));
    sb.from("companies").select("id,name").order("name").then(({ data }) => setCompanies(data ?? []));
  }, []);

  const companyName = (id: string | null) => companies.find((c) => c.id === id)?.name ?? "";

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter(
      (c) =>
        !q ||
        [c.first_name, c.last_name, c.email, c.title, companies.find((x) => x.id === c.company_id)?.name].some((f) =>
          f?.toLowerCase().includes(q)
        )
    );
  }, [contacts, companies, query]);

  return (
    <div className="p-3 sm:p-6">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Contacts</h1>
          <p className="text-sm text-slate-500">{contacts.length} people</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-2 top-2 text-slate-400" />
            <input className="input w-56 pl-7" placeholder="Search contacts" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus size={14} /> New contact
          </button>
        </div>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Title</th>
              <th className="px-4 py-2">Company</th>
              <th className="px-4 py-2">Email</th>
              <th className="px-4 py-2">Phone</th>
              <th className="px-4 py-2">Owner</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((c) => (
              <tr key={c.id} className="cursor-pointer hover:bg-slate-50" onClick={() => router.push(`/crm/contacts/${c.id}`)}>
                <td className="px-4 py-2 font-medium">
                  {c.first_name} {c.last_name}
                </td>
                <td className="px-4 py-2 text-slate-500">{c.title}</td>
                <td className="px-4 py-2">{companyName(c.company_id)}</td>
                <td className="px-4 py-2 text-slate-500">{c.email}</td>
                <td className="px-4 py-2 text-slate-500">{c.phone}</td>
                <td className="px-4 py-2">
                  <Avatar profile={c.owner_id ? byId[c.owner_id] : null} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <p className="p-8 text-center text-sm text-slate-400">No contacts yet.</p>}
      </div>

      {creating && (
        <NewContact companies={companies} onClose={() => setCreating(false)} onCreated={(id) => router.push(`/crm/contacts/${id}`)} />
      )}
    </div>
  );
}

function NewContact({
  companies,
  onClose,
  onCreated,
}: {
  companies: Pick<Company, "id" | "name">[];
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [f, setF] = useState({ first_name: "", last_name: "", email: "", phone: "", title: "", company_id: "" });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null]));
    const { data, error } = await supabase().from("contacts").insert(clean).select("id").single();
    if (error) return alert(error.message);
    onCreated(data.id);
  }
  const input = (k: keyof typeof f, label: string, type = "text") => (
    <div>
      <label className="label">{label}</label>
      <input
        type={type}
        className="input"
        required={k === "first_name"}
        value={f[k]}
        onChange={(e) => setF({ ...f, [k]: e.target.value })}
      />
    </div>
  );
  return (
    <Modal title="New contact" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          {input("first_name", "First name")}
          {input("last_name", "Last name")}
          {input("email", "Email", "email")}
          {input("phone", "Phone")}
          {input("title", "Title")}
          <div>
            <label className="label">Company</label>
            <select className="input" value={f.company_id} onChange={(e) => setF({ ...f, company_id: e.target.value })}>
              <option value="">—</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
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
