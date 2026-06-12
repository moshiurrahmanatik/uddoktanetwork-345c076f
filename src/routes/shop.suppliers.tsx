import { createFileRoute } from "@tanstack/react-router";
import { AccountGate } from "@/components/AccountGate";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, Truck, Phone } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/shop/suppliers")({
  head: () => ({ meta: [{ title: "সাপ্লাইয়ার — দোকান" }] }),
  component: () => (<AccountGate allow="shop"><SuppliersPage /></AccountGate>),
});

type Supplier = { id: string; name: string; phone: string | null; address: string | null; due_amount: number; notes: string | null };

function SuppliersPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Supplier[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("shop_suppliers").select("*").order("name");
    setItems((data as Supplier[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { if (user) load(); }, [user]);

  const remove = async (id: string) => {
    if (!confirm("মুছবেন?")) return;
    const { error } = await supabase.from("shop_suppliers").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে"); load();
  };

  const totalDue = items.reduce((s, x) => s + Number(x.due_amount), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">সাপ্লাইয়ার</h1>
          <p className="text-sm text-muted-foreground">{items.length} জন • মোট বকেয়া <b className="text-rose-600">৳{totalDue.toLocaleString("bn-BD")}</b></p>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
          <DialogTrigger asChild><Button onClick={() => setEditing(null)}><Plus className="h-4 w-4 mr-1" /> সাপ্লাইয়ার</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? "সম্পাদনা" : "নতুন সাপ্লাইয়ার"}</DialogTitle></DialogHeader>
            <SupplierForm userId={user?.id ?? ""} initial={editing} onSaved={() => { setOpen(false); setEditing(null); load(); }} />
          </DialogContent>
        </Dialog>
      </div>

      {loading ? <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p> : (
        <div className="space-y-2">
          {items.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">কোনো সাপ্লাইয়ার নেই।</p>}
          {items.map((s) => (
            <Card key={s.id} className="p-3 flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-sky-600" />
                  <p className="font-semibold truncate">{s.name}</p>
                </div>
                {s.phone && <p className="text-xs text-muted-foreground inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {s.phone}</p>}
                {s.address && <p className="text-xs text-muted-foreground">{s.address}</p>}
                {Number(s.due_amount) > 0 && <p className="text-xs text-rose-600 font-semibold">বকেয়া: ৳{Number(s.due_amount).toLocaleString("bn-BD")}</p>}
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" onClick={() => { setEditing(s); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" onClick={() => remove(s.id)}><Trash2 className="h-4 w-4 text-rose-500" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function SupplierForm({ userId, initial, onSaved }: { userId: string; initial: Supplier | null; onSaved: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [due, setDue] = useState(initial?.due_amount.toString() ?? "0");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim()) return toast.error("নাম দিন");
    setBusy(true);
    const payload = {
      user_id: userId, name: name.trim(),
      phone: phone.trim() || null, address: address.trim() || null,
      due_amount: Number(due) || 0, notes: notes.trim() || null,
    };
    const { error } = initial
      ? await supabase.from("shop_suppliers").update(payload).eq("id", initial.id)
      : await supabase.from("shop_suppliers").insert(payload);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("সংরক্ষিত"); onSaved();
  };

  return (
    <div className="space-y-3">
      <div><label className="text-xs font-medium">নাম *</label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div><label className="text-xs font-medium">ফোন</label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
      <div><label className="text-xs font-medium">ঠিকানা</label><Input value={address} onChange={(e) => setAddress(e.target.value)} /></div>
      <div><label className="text-xs font-medium">বকেয়া (৳)</label><Input type="number" value={due} onChange={(e) => setDue(e.target.value)} /></div>
      <div><label className="text-xs font-medium">নোট</label><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      <Button onClick={save} disabled={busy} className="w-full">{busy ? "সংরক্ষণ…" : "সংরক্ষণ"}</Button>
    </div>
  );
}
