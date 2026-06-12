import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FileText, Plus, Trash2, CheckCircle2, Send } from "lucide-react";
import { AccountGuard } from "@/components/AccountGuard";
import { freelancerStore, useFreelancerData, invoiceTotal, type FInvoice, type FInvoiceItem, type FInvoiceStatus } from "@/lib/freelancer-store";

export const Route = createFileRoute("/freelancer/invoices")({
  head: () => ({ meta: [{ title: "ইনভয়েস — ফ্রিল্যান্সার" }] }),
  component: () => (
    <AccountGuard allow="freelancer">
      <InvoicesPage />
    </AccountGuard>
  ),
});

const statusLabel: Record<FInvoiceStatus, string> = {
  draft: "ড্রাফট", sent: "পাঠানো", paid: "পেইড", overdue: "ওভারডিউ",
};
const statusColor: Record<FInvoiceStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  sent: "bg-primary/15 text-primary",
  paid: "bg-success/15 text-success",
  overdue: "bg-destructive/15 text-destructive",
};

function InvoicesPage() {
  const { invoices, clients, projects } = useFreelancerData();
  const [open, setOpen] = useState(false);
  const [number, setNumber] = useState(`INV-${Date.now().toString().slice(-6)}`);
  const [clientId, setClientId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [currency, setCurrency] = useState<"USD" | "BDT" | "EUR">("USD");
  const [taxPct, setTaxPct] = useState("0");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [items, setItems] = useState<FInvoiceItem[]>([{ description: "", quantity: 1, rate: 0 }]);
  const [notes, setNotes] = useState("");

  const addItem = () => setItems([...items, { description: "", quantity: 1, rate: 0 }]);
  const upItem = (i: number, patch: Partial<FInvoiceItem>) =>
    setItems(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const rmItem = (i: number) => setItems(items.filter((_, idx) => idx !== i));

  const previewTotal = invoiceTotal({ items, currency, tax_percent: Number(taxPct) || 0 } as FInvoice);

  const save = () => {
    if (!items.some((it) => it.description.trim())) { alert("কমপক্ষে একটি আইটেম দিন"); return; }
    freelancerStore.addInvoice({
      number, client_id: clientId || undefined, project_id: projectId || undefined,
      items: items.filter((it) => it.description.trim()),
      currency, tax_percent: Number(taxPct) || 0,
      status: "draft", issue_date: issueDate, due_date: dueDate || undefined,
      notes: notes || undefined,
    });
    setOpen(false);
    setNumber(`INV-${Date.now().toString().slice(-6)}`);
    setItems([{ description: "", quantity: 1, rate: 0 }]);
    setNotes(""); setClientId(""); setProjectId("");
  };

  const markPaid = (id: string) => freelancerStore.updateInvoice(id, { status: "paid", paid_at: new Date().toISOString() });
  const markSent = (id: string) => freelancerStore.updateInvoice(id, { status: "sent" });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="icon-tile h-10 w-10"><FileText className="h-5 w-5" /></div>
          <div>
            <h1 className="text-xl font-bold">ইনভয়েস</h1>
            <p className="text-xs text-muted-foreground">{invoices.length}টি ইনভয়েস</p>
          </div>
        </div>
        <button onClick={() => setOpen(!open)} className="btn-shine inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          <Plus className="h-4 w-4" /> নতুন
        </button>
      </div>

      {open && (
        <div className="card-premium space-y-4 p-5 animate-fade-in">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Input label="নম্বর" value={number} onChange={setNumber} />
            <div>
              <label className="text-xs font-medium">মুদ্রা</label>
              <select value={currency} onChange={(e) => setCurrency(e.target.value as any)}
                className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
                <option>USD</option><option>BDT</option><option>EUR</option>
              </select>
            </div>
            <Input label="ইস্যু তারিখ" value={issueDate} onChange={setIssueDate} type="date" />
            <Input label="ডিউ তারিখ" value={dueDate} onChange={setDueDate} type="date" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium">ক্লায়েন্ট</label>
              <select value={clientId} onChange={(e) => setClientId(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
                <option value="">— নেই —</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium">প্রজেক্ট</label>
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
                <option value="">— নেই —</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold">আইটেম</label>
              <button onClick={addItem} className="text-xs text-primary hover:underline">+ আইটেম যোগ</button>
            </div>
            <div className="space-y-2">
              {items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input value={it.description} onChange={(e) => upItem(idx, { description: e.target.value })} placeholder="বর্ণনা"
                    className="col-span-6 h-9 rounded-lg border border-input bg-background px-2 text-sm" />
                  <input type="number" value={it.quantity} onChange={(e) => upItem(idx, { quantity: Number(e.target.value) })}
                    className="col-span-2 h-9 rounded-lg border border-input bg-background px-2 text-sm" />
                  <input type="number" value={it.rate} onChange={(e) => upItem(idx, { rate: Number(e.target.value) })}
                    className="col-span-3 h-9 rounded-lg border border-input bg-background px-2 text-sm" />
                  <button onClick={() => rmItem(idx)} className="col-span-1 text-destructive"><Trash2 className="mx-auto h-4 w-4" /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="ট্যাক্স %" value={taxPct} onChange={setTaxPct} type="number" />
            <Input label="নোটস" value={notes} onChange={setNotes} />
          </div>

          <div className="rounded-xl bg-muted/40 p-3 text-sm">
            <div className="flex justify-between"><span>সাবটোটাল</span><span>{currency} {previewTotal.subtotal.toFixed(2)}</span></div>
            <div className="flex justify-between"><span>ট্যাক্স</span><span>{currency} {previewTotal.tax.toFixed(2)}</span></div>
            <div className="mt-1 flex justify-between border-t border-border pt-1 font-bold"><span>মোট</span><span>{currency} {previewTotal.total.toFixed(2)}</span></div>
          </div>

          <div className="flex gap-2">
            <button onClick={save} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">সংরক্ষণ</button>
            <button onClick={() => setOpen(false)} className="rounded-lg border border-border px-4 py-2 text-sm">বাতিল</button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {invoices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">কোনো ইনভয়েস নেই।</div>
        ) : invoices.map((i) => {
          const client = clients.find((c) => c.id === i.client_id);
          const t = invoiceTotal(i);
          const isOverdue = i.status === "sent" && i.due_date && new Date(i.due_date) < new Date();
          const eff: FInvoiceStatus = isOverdue ? "overdue" : i.status;
          return (
            <div key={i.id} className="card-premium p-4 animate-fade-in">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold">{i.number}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statusColor[eff]}`}>{statusLabel[eff]}</span>
                  </div>
                  {client && <div className="mt-0.5 text-xs text-muted-foreground">{client.name}</div>}
                  <div className="mt-1 text-xs text-muted-foreground">ইস্যু: {i.issue_date}{i.due_date && ` · ডিউ: ${i.due_date}`}</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold">{i.currency} {t.total.toFixed(2)}</div>
                  <div className="mt-1 flex justify-end gap-1">
                    {i.status === "draft" && <button onClick={() => markSent(i.id)} title="পাঠানো" className="rounded-md bg-primary/10 p-1.5 text-primary hover:bg-primary/20"><Send className="h-3.5 w-3.5" /></button>}
                    {i.status !== "paid" && <button onClick={() => markPaid(i.id)} title="পেইড" className="rounded-md bg-success/10 p-1.5 text-success hover:bg-success/20"><CheckCircle2 className="h-3.5 w-3.5" /></button>}
                    <button onClick={() => { if (confirm("মুছবেন?")) freelancerStore.removeInvoice(i.id); }} className="rounded-md bg-destructive/10 p-1.5 text-destructive hover:bg-destructive/20"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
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
