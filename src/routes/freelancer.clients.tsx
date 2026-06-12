import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Users, Plus, Trash2, Mail, Phone, Globe, Building2 } from "lucide-react";
import { AccountGuard } from "@/components/AccountGuard";
import { freelancerStore, useFreelancerData, type FClient } from "@/lib/freelancer-store";

export const Route = createFileRoute("/freelancer/clients")({
  head: () => ({ meta: [{ title: "ক্লায়েন্ট — ফ্রিল্যান্সার" }] }),
  component: () => (
    <AccountGuard allow="freelancer">
      <ClientsPage />
    </AccountGuard>
  ),
});

function ClientsPage() {
  const { clients } = useFreelancerData();
  const [form, setForm] = useState<Partial<FClient>>({});
  const [open, setOpen] = useState(false);

  const save = () => {
    if (!form.name?.trim()) return;
    freelancerStore.addClient({
      name: form.name.trim(),
      company: form.company?.trim(),
      email: form.email?.trim(),
      phone: form.phone?.trim(),
      country: form.country?.trim(),
      notes: form.notes?.trim(),
    });
    setForm({}); setOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="icon-tile h-10 w-10"><Users className="h-5 w-5" /></div>
          <div>
            <h1 className="text-xl font-bold">ক্লায়েন্ট</h1>
            <p className="text-xs text-muted-foreground">{clients.length}টি ক্লায়েন্ট</p>
          </div>
        </div>
        <button onClick={() => setOpen(!open)} className="btn-shine inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          <Plus className="h-4 w-4" /> নতুন
        </button>
      </div>

      {open && (
        <div className="card-premium space-y-3 p-5 animate-fade-in">
          <Input label="নাম *" value={form.name || ""} onChange={(v) => setForm({ ...form, name: v })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="কোম্পানি" value={form.company || ""} onChange={(v) => setForm({ ...form, company: v })} />
            <Input label="দেশ" value={form.country || ""} onChange={(v) => setForm({ ...form, country: v })} />
            <Input label="ইমেইল" value={form.email || ""} onChange={(v) => setForm({ ...form, email: v })} />
            <Input label="ফোন" value={form.phone || ""} onChange={(v) => setForm({ ...form, phone: v })} />
          </div>
          <Input label="নোটস" value={form.notes || ""} onChange={(v) => setForm({ ...form, notes: v })} />
          <div className="flex gap-2">
            <button onClick={save} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">সংরক্ষণ</button>
            <button onClick={() => { setOpen(false); setForm({}); }} className="rounded-lg border border-border px-4 py-2 text-sm">বাতিল</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {clients.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            কোনো ক্লায়েন্ট নেই। উপরের “নতুন” বাটনে ক্লিক করুন।
          </div>
        ) : clients.map((c) => (
          <div key={c.id} className="card-premium p-4 animate-fade-in">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-bold">{c.name}</div>
                {c.company && <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><Building2 className="h-3 w-3" />{c.company}</div>}
              </div>
              <button onClick={() => { if (confirm("মুছবেন?")) freelancerStore.removeClient(c.id); }} className="text-destructive hover:opacity-70"><Trash2 className="h-4 w-4" /></button>
            </div>
            <div className="mt-3 space-y-1 text-xs">
              {c.email && <div className="flex items-center gap-1.5"><Mail className="h-3 w-3 text-muted-foreground" />{c.email}</div>}
              {c.phone && <div className="flex items-center gap-1.5"><Phone className="h-3 w-3 text-muted-foreground" />{c.phone}</div>}
              {c.country && <div className="flex items-center gap-1.5"><Globe className="h-3 w-3 text-muted-foreground" />{c.country}</div>}
            </div>
            {c.notes && <p className="mt-2 text-xs text-muted-foreground">{c.notes}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-xs font-medium">{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20" />
    </div>
  );
}
