import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Briefcase, Plus, Trash2, Calendar, DollarSign } from "lucide-react";
import { AccountGuard } from "@/components/AccountGuard";
import { freelancerStore, useFreelancerData, type FProject, type FProjectStatus } from "@/lib/freelancer-store";

export const Route = createFileRoute("/freelancer/projects")({
  head: () => ({ meta: [{ title: "প্রজেক্ট — ফ্রিল্যান্সার" }] }),
  component: () => (
    <AccountGuard allow="freelancer">
      <ProjectsPage />
    </AccountGuard>
  ),
});

const statusColor: Record<FProjectStatus, string> = {
  active: "bg-success/15 text-success",
  paused: "bg-warning/15 text-warning",
  completed: "bg-primary/15 text-primary",
  cancelled: "bg-muted text-muted-foreground",
};
const statusLabel: Record<FProjectStatus, string> = {
  active: "চলমান", paused: "বিরতি", completed: "সম্পন্ন", cancelled: "বাতিল",
};

function ProjectsPage() {
  const { projects, clients } = useFreelancerData();
  const [form, setForm] = useState<Partial<FProject>>({ status: "active", currency: "USD" });
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<FProjectStatus | "all">("all");

  const save = () => {
    if (!form.title?.trim()) return;
    freelancerStore.addProject({
      title: form.title.trim(),
      description: form.description?.trim(),
      status: (form.status as FProjectStatus) || "active",
      client_id: form.client_id || undefined,
      hourly_rate: form.hourly_rate ? Number(form.hourly_rate) : undefined,
      currency: (form.currency as any) || "USD",
      budget: form.budget ? Number(form.budget) : undefined,
      deadline: form.deadline || undefined,
    });
    setForm({ status: "active", currency: "USD" }); setOpen(false);
  };

  const filtered = filter === "all" ? projects : projects.filter((p) => p.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="icon-tile h-10 w-10"><Briefcase className="h-5 w-5" /></div>
          <div>
            <h1 className="text-xl font-bold">প্রজেক্ট</h1>
            <p className="text-xs text-muted-foreground">{projects.length}টি প্রজেক্ট</p>
          </div>
        </div>
        <button onClick={() => setOpen(!open)} className="btn-shine inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          <Plus className="h-4 w-4" /> নতুন
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["all", "active", "paused", "completed", "cancelled"] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${filter === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}>
            {s === "all" ? "সব" : statusLabel[s]}
          </button>
        ))}
      </div>

      {open && (
        <div className="card-premium space-y-3 p-5 animate-fade-in">
          <Input label="প্রজেক্ট নাম *" value={form.title || ""} onChange={(v) => setForm({ ...form, title: v })} />
          <div>
            <label className="text-xs font-medium">ক্লায়েন্ট</label>
            <select value={form.client_id || ""} onChange={(e) => setForm({ ...form, client_id: e.target.value })}
              className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
              <option value="">— নেই —</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-medium">স্ট্যাটাস</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as FProjectStatus })}
                className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
                {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium">মুদ্রা</label>
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as any })}
                className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
                <option>USD</option><option>BDT</option><option>EUR</option>
              </select>
            </div>
            <Input label="ঘণ্টা-রেট" value={String(form.hourly_rate || "")} onChange={(v) => setForm({ ...form, hourly_rate: Number(v) || undefined })} type="number" />
            <Input label="বাজেট" value={String(form.budget || "")} onChange={(v) => setForm({ ...form, budget: Number(v) || undefined })} type="number" />
            <Input label="ডেডলাইন" value={form.deadline || ""} onChange={(v) => setForm({ ...form, deadline: v })} type="date" />
          </div>
          <Input label="বর্ণনা" value={form.description || ""} onChange={(v) => setForm({ ...form, description: v })} />
          <div className="flex gap-2">
            <button onClick={save} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">সংরক্ষণ</button>
            <button onClick={() => setOpen(false)} className="rounded-lg border border-border px-4 py-2 text-sm">বাতিল</button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            কোনো প্রজেক্ট নেই।
          </div>
        ) : filtered.map((p) => {
          const client = clients.find((c) => c.id === p.client_id);
          return (
            <div key={p.id} className="card-premium p-4 animate-fade-in">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold">{p.title}</h3>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statusColor[p.status]}`}>{statusLabel[p.status]}</span>
                  </div>
                  {client && <div className="mt-0.5 text-xs text-muted-foreground">{client.name}</div>}
                  {p.description && <p className="mt-2 text-xs text-muted-foreground">{p.description}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {p.budget && <span className="flex items-center gap-1"><DollarSign className="h-3 w-3" />{p.currency} {p.budget.toLocaleString()}</span>}
                    {p.hourly_rate && <span>{p.currency} {p.hourly_rate}/hr</span>}
                    {p.deadline && <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{p.deadline}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select value={p.status} onChange={(e) => freelancerStore.updateProject(p.id, { status: e.target.value as FProjectStatus })}
                    className="h-8 rounded-lg border border-input bg-background px-2 text-xs">
                    {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <button onClick={() => { if (confirm("মুছবেন?")) freelancerStore.removeProject(p.id); }} className="text-destructive hover:opacity-70"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Input({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div>
      <label className="text-xs font-medium">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20" />
    </div>
  );
}
