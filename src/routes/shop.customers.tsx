import { createFileRoute } from "@tanstack/react-router";
import { AccountGate } from "@/components/AccountGate";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Users, Phone, Calendar, ShoppingCart, ArrowRight, Plus, UserPlus, ScanLine, Printer, IdCard, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { NidScanner, type NidScanResult } from "@/components/nid/NidScanner";
import { orgStore, NIKOSH_FONT_CSS, PRINT_FONT_FAMILY } from "@/lib/org-store";
import { NewSaleForm, type SaleProduct } from "@/components/shop/NewSaleForm";
import { SaleReceiptDialog, type ReceiptData } from "@/components/SaleReceipt";

export const Route = createFileRoute("/shop/customers")({
  head: () => ({
    meta: [
      { title: "গ্রাহক — দোকান হিসাব" },
      { name: "description", content: "দোকানের গ্রাহকদের তালিকা, NID স্ক্যান, প্রোফাইল ও বাকি।" },
    ],
  }),
  component: () => (<AccountGate allow="shop"><CustomersPage /></AccountGate>),
});

type Sale = {
  id: string; sale_date: string; customer_name: string | null; customer_phone: string | null;
  total: number; paid: number; due: number; payment_method: string | null; notes: string | null;
};

type CustomerRow = {
  id: string; user_id: string; name: string; phone: string | null; nid: string | null;
  birth_reg: string | null; area: string | null; father_name: string | null; notes: string | null;
};

type CustomerProfile = {
  source: "db" | "sale";
  key: string;
  id?: string;
  name: string;
  phone: string | null;
  nid?: string | null;
  birth_reg?: string | null;
  area?: string | null;
  father_name?: string | null;
  notes?: string | null;
  visits: number;
  totalSpent: number;
  totalDue: number;
  lastDate: string;
  sales: Sale[];
};

const bn = (n: number) => Number(n || 0).toLocaleString("bn-BD");

function CustomersPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [products, setProducts] = useState<SaleProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<CustomerProfile | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmt, setPayAmt] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [saleFor, setSaleFor] = useState<CustomerProfile | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [s, c, p] = await Promise.all([
      supabase.from("shop_sales")
        .select("id,sale_date,customer_name,customer_phone,total,paid,due,payment_method,notes")
        .order("sale_date", { ascending: false }).limit(2000),
      supabase.from("customers")
        .select("id,user_id,name,phone,nid,birth_reg,area,father_name,notes")
        .eq("active", true).order("created_at", { ascending: false }),
      supabase.from("shop_products")
        .select("id,name,sell_price,stock,barcode,unit,kind")
        .eq("active", true).order("name"),
    ]);
    if (s.error) toast.error(s.error.message);
    if (c.error) toast.error(c.error.message);
    setSales((s.data ?? []) as Sale[]);
    setRows((c.data ?? []) as CustomerRow[]);
    setProducts((p.data ?? []) as SaleProduct[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);


  const customers = useMemo<CustomerProfile[]>(() => {
    const map = new Map<string, CustomerProfile>();

    // Seed with DB customers
    for (const c of rows) {
      const phone = (c.phone ?? "").trim();
      const key = phone || `id:${c.id}`;
      map.set(key, {
        source: "db",
        key,
        id: c.id,
        name: c.name,
        phone: phone || null,
        nid: c.nid,
        birth_reg: c.birth_reg,
        area: c.area,
        father_name: c.father_name,
        notes: c.notes,
        visits: 0, totalSpent: 0, totalDue: 0,
        lastDate: "",
        sales: [],
      });
    }

    // Merge sales
    for (const s of sales) {
      const phone = (s.customer_phone ?? "").trim();
      const name = (s.customer_name ?? "").trim();
      if (!phone && !name) continue;
      const key = phone || `name:${name.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.visits += 1;
        existing.totalSpent += Number(s.total || 0);
        existing.totalDue += Number(s.due || 0);
        if (s.sale_date > existing.lastDate) existing.lastDate = s.sale_date;
        if (!existing.name && name) existing.name = name;
        existing.sales.push(s);
      } else {
        map.set(key, {
          source: "sale",
          key,
          name: name || "অজ্ঞাত",
          phone: phone || null,
          visits: 1, totalSpent: Number(s.total || 0), totalDue: Number(s.due || 0),
          lastDate: s.sale_date, sales: [s],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => (b.lastDate || "").localeCompare(a.lastDate || ""));
  }, [sales, rows]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return customers;
    return customers.filter((c) =>
      c.name.toLowerCase().includes(t)
      || (c.phone ?? "").toLowerCase().includes(t)
      || (c.nid ?? "").toLowerCase().includes(t)
      || (c.birth_reg ?? "").toLowerCase().includes(t)
    );
  }, [customers, q]);

  const totals = useMemo(() => ({
    count: customers.length,
    spent: customers.reduce((s, c) => s + c.totalSpent, 0),
    due: customers.reduce((s, c) => s + c.totalDue, 0),
  }), [customers]);

  const recordPayment = async (sale: Sale) => {
    const amt = Number(payAmt);
    if (!amt || amt <= 0) return toast.error("সঠিক পরিমাণ দিন");
    if (amt > Number(sale.due)) return toast.error("বাকির চেয়ে বেশি দেওয়া যাবে না");
    const { error } = await supabase.from("shop_sales")
      .update({ paid: Number(sale.paid) + amt, due: Number(sale.due) - amt })
      .eq("id", sale.id);
    if (error) return toast.error(error.message);
    toast.success("পেমেন্ট রেকর্ড হয়েছে");
    setPayingId(null); setPayAmt("");
    await load();
    setSelected((prev) => prev ? customers.find((c) => c.key === prev.key) ?? prev : prev);
  };

  const deleteCustomer = async (id: string) => {
    if (!confirm("এই গ্রাহক মুছবেন?")) return;
    const { error } = await supabase.from("customers").update({ active: false }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে");
    setSelected(null);
    load();
  };

  const printProfile = (c: CustomerProfile) => {
    const org = orgStore.get();
    const shopName = org.name || "";
    const shopAddress = [org.union && `${org.union} ইউনিয়ন`, org.upazila, org.district].filter(Boolean).join(", ");
    const w = window.open("", "_blank", "width=820,height=1100");
    if (!w) return;
    const salesRows = c.sales.map((s) => `
      <tr>
        <td>${s.sale_date}</td>
        <td>${s.payment_method ?? "—"}</td>
        <td class="r">৳${bn(Number(s.total))}</td>
        <td class="r">৳${bn(Number(s.paid))}</td>
        <td class="r" style="color:${Number(s.due) > 0 ? "#b91c1c" : "#000"}">৳${bn(Number(s.due))}</td>
      </tr>`).join("");
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"/>
      <title>গ্রাহক প্রোফাইল — ${c.name}</title>
      <style>
        ${NIKOSH_FONT_CSS}
        @page { size: A4; margin: 12mm; }
        body { font-family: ${PRINT_FONT_FAMILY}; color:#111; font-size: 13px; margin:0; }
        h1 { margin:0 0 4px; font-size: 22px; text-align:center; }
        .sub { text-align:center; color:#555; font-size:11px; margin-bottom: 14px; border-bottom: 2px solid #111; padding-bottom: 8px; }
        .title { text-align:center; font-size: 16px; font-weight:800; background:#111; color:#fff; padding:4px 12px; display:inline-block; border-radius:4px; margin: 8px auto; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .center { text-align: center; }
        .grid { display:grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; margin: 10px 0 14px; }
        .grid .row { padding: 4px 6px; background:#f3f4f6; border-radius:4px; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .grid .row b { display:block; font-size: 10px; color:#555; font-weight:600; }
        .stats { display:grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 10px 0; }
        .stat { padding: 8px; border:1px solid #ddd; border-radius:6px; text-align:center; }
        .stat b { display:block; font-size: 18px; }
        .stat span { font-size: 10px; color: #555; }
        table { width:100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
        th, td { border:1px solid #ccc; padding: 4px 6px; text-align: left; }
        th { background: #f3f4f6; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .r { text-align: right; }
        .foot { margin-top: 20px; text-align:center; font-size: 10px; color:#666; }
        .noprint { text-align:center; margin: 14px; }
        @media print { .noprint { display:none; } }
      </style></head><body>
      <h1>${shopName}</h1>
      <div class="sub">${shopAddress}${org.phone ? ` • ${org.phone}` : ""}</div>
      <div class="center"><div class="title">গ্রাহক প্রোফাইল</div></div>
      <div class="grid">
        <div class="row"><b>নাম</b>${c.name || "—"}</div>
        <div class="row"><b>মোবাইল</b>${c.phone || "—"}</div>
        <div class="row"><b>পিতা/স্বামী</b>${c.father_name || "—"}</div>
        <div class="row"><b>এলাকা</b>${c.area || "—"}</div>
        <div class="row"><b>NID</b>${c.nid || "—"}</div>
        <div class="row"><b>জন্ম নিবন্ধন</b>${c.birth_reg || "—"}</div>
      </div>
      <div class="stats">
        <div class="stat"><b>${bn(c.visits)}</b><span>মোট ভিজিট</span></div>
        <div class="stat"><b>৳${bn(c.totalSpent)}</b><span>মোট কিনেছে</span></div>
        <div class="stat" style="color:#15803d"><b>৳${bn(c.totalSpent - c.totalDue)}</b><span>পরিশোধিত</span></div>
        <div class="stat" style="color:#b91c1c"><b>৳${bn(c.totalDue)}</b><span>বাকি</span></div>
      </div>
      ${c.sales.length ? `<table>
        <thead><tr><th>তারিখ</th><th>পদ্ধতি</th><th class="r">মোট</th><th class="r">পরিশোধিত</th><th class="r">বাকি</th></tr></thead>
        <tbody>${salesRows}</tbody>
      </table>` : ""}
      ${c.notes ? `<p style="margin-top:10px;font-size:11px"><b>নোট:</b> ${c.notes}</p>` : ""}
      <div class="foot">তৈরি: ${new Date().toLocaleString("bn-BD")}</div>
      <div class="noprint">
        <button onclick="window.print()" style="padding:10px 20px;background:#111;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700">প্রিন্ট</button>
      </div>
      <script>window.onload=()=>setTimeout(()=>window.print(),300);</script>
    </body></html>`);
    w.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Users className="h-6 w-6" /> গ্রাহক</h1>
          <p className="text-sm text-muted-foreground">তালিকা, NID স্ক্যান ও প্রোফাইল</p>
        </div>
        <Dialog open={newOpen} onOpenChange={setNewOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><UserPlus className="h-4 w-4 mr-1" /> নতুন গ্রাহক</Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>নতুন গ্রাহক যোগ করুন</DialogTitle></DialogHeader>
            <CustomerForm
              userId={user?.id ?? ""}
              onSaved={() => { setNewOpen(false); load(); }}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Card className="p-3">
          <p className="text-[11px] text-muted-foreground">মোট গ্রাহক</p>
          <p className="text-xl font-bold">{bn(totals.count)}</p>
        </Card>
        <Card className="p-3 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5">
          <p className="text-[11px] text-muted-foreground">মোট বিক্রি</p>
          <p className="text-xl font-bold text-emerald-600">৳{bn(totals.spent)}</p>
        </Card>
        <Card className="p-3 bg-gradient-to-br from-amber-500/10 to-amber-500/5">
          <p className="text-[11px] text-muted-foreground">মোট বাকি</p>
          <p className="text-xl font-bold text-amber-600">৳{bn(totals.due)}</p>
        </Card>
      </div>

      <Input placeholder="নাম / ফোন / NID / জন্ম নিবন্ধন দিয়ে খুঁজুন..." value={q} onChange={(e) => setQ(e.target.value)} />

      {loading ? (
        <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground text-sm">
          কোনো গ্রাহক পাওয়া যায়নি।
          <div className="mt-3">
            <Button size="sm" onClick={() => setNewOpen(true)}><UserPlus className="h-3 w-3 mr-1" /> প্রথম গ্রাহক যোগ করুন</Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((c) => (
            <Card key={c.key} className="p-3 hover:border-primary/60 cursor-pointer" onClick={() => setSelected(c)}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate flex items-center gap-1.5">
                    {c.name}
                    {c.source === "db" && <span className="text-[9px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">রেজিস্টার্ড</span>}
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground mt-1">
                    {c.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</span>}
                    {c.nid && <span className="flex items-center gap-1"><IdCard className="h-3 w-3" />{c.nid.slice(-6)}</span>}
                    {c.lastDate && <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{c.lastDate}</span>}
                    {c.visits > 0 && <span className="flex items-center gap-1"><ShoppingCart className="h-3 w-3" />{c.visits} বার</span>}
                  </div>
                  {(c.totalSpent > 0 || c.totalDue > 0) && (
                    <div className="mt-2 flex flex-wrap gap-3 text-sm">
                      <span className="text-emerald-600">কিনেছে: ৳{bn(c.totalSpent)}</span>
                      {c.totalDue > 0 && <span className="text-amber-600 font-bold">বাকি: ৳{bn(c.totalDue)}</span>}
                    </div>
                  )}
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground self-center" />
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => { if (!o) { setSelected(null); setPayingId(null); setPayAmt(""); } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.name}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <Card className="p-3">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {selected.phone && <div><span className="text-muted-foreground">ফোন:</span> <b>{selected.phone}</b></div>}
                    {selected.nid && <div><span className="text-muted-foreground">NID:</span> <b>{selected.nid}</b></div>}
                    {selected.birth_reg && <div><span className="text-muted-foreground">জন্ম নিবন্ধন:</span> <b>{selected.birth_reg}</b></div>}
                    {selected.father_name && <div><span className="text-muted-foreground">পিতা:</span> <b>{selected.father_name}</b></div>}
                    {selected.area && <div><span className="text-muted-foreground">এলাকা:</span> <b>{selected.area}</b></div>}
                    <div><span className="text-muted-foreground">ভিজিট:</span> <b>{selected.visits}</b></div>
                    <div><span className="text-muted-foreground">কিনেছে:</span> <b className="text-emerald-600">৳{bn(selected.totalSpent)}</b></div>
                    <div><span className="text-muted-foreground">বাকি:</span> <b className="text-amber-600">৳{bn(selected.totalDue)}</b></div>
                  </div>
                </Card>

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" className="flex-1 min-w-[110px]" onClick={() => setSaleFor(selected)}>
                    <Plus className="h-3 w-3 mr-1" /> নতুন বিক্রি
                  </Button>
                  <Button size="sm" variant="outline" className="flex-1 min-w-[110px]" onClick={() => printProfile(selected)}>
                    <Printer className="h-3 w-3 mr-1" /> প্রোফাইল প্রিন্ট
                  </Button>
                  {selected.id && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => {
                        const row = rows.find((r) => r.id === selected.id);
                        if (row) setEditing(row);
                      }}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={async () => {
                        if (!selected.id) return;
                        if (!confirm("রেজিস্টার্ড থেকে সাধারণ গ্রাহকে রূপান্তর করবেন? বিক্রয় ইতিহাস থাকবে।")) return;
                        const { error } = await supabase.from("customers").update({ active: false }).eq("id", selected.id);
                        if (error) return toast.error(error.message);
                        toast.success("সাধারণ গ্রাহকে রূপান্তর হয়েছে");
                        setSelected(null); load();
                      }} title="সাধারণ গ্রাহকে রূপান্তর">
                        সাধারণ
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => selected.id && deleteCustomer(selected.id)}>
                        <Trash2 className="h-3 w-3 text-rose-500" />
                      </Button>
                    </>
                  )}
                </div>

                {selected.sales.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold mb-2">ক্রয় ইতিহাস</p>
                    <div className="space-y-2">
                      {selected.sales.map((s) => (
                        <Card key={s.id} className="p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-muted-foreground">{s.sale_date} • {s.payment_method ?? "—"}</p>
                              <div className="mt-1 flex flex-wrap gap-x-3 text-xs">
                                <span>মোট: <b>৳{bn(Number(s.total))}</b></span>
                                <span className="text-emerald-600">পরি.: ৳{bn(Number(s.paid))}</span>
                                {Number(s.due) > 0 && <span className="text-amber-600">বাকি: ৳{bn(Number(s.due))}</span>}
                              </div>
                            </div>
                            {Number(s.due) > 0 && (
                              payingId === s.id ? (
                                <div className="flex gap-1">
                                  <Input type="number" autoFocus placeholder="টাকা" value={payAmt}
                                    onChange={(e) => setPayAmt(e.target.value)} className="w-20 h-8" />
                                  <Button size="sm" onClick={() => recordPayment(s)}>দিন</Button>
                                </div>
                              ) : (
                                <Button size="sm" variant="outline" onClick={() => { setPayingId(s.id); setPayAmt(String(s.due)); }}>
                                  <Plus className="h-3 w-3 mr-1" /> পেমেন্ট
                                </Button>
                              )
                            )}
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {selected.source === "sale" && !selected.id && (
                  <Card className="p-3 bg-amber-500/5 border-amber-500/30">
                    <p className="text-xs text-amber-700 mb-2">এই গ্রাহক রেজিস্টার্ড নয় — শুধু বিক্রয় থেকে। প্রোফাইলে সংরক্ষণ করলে বিক্রয় ইতিহাস স্বয়ংক্রিয়ভাবে রেজিস্টার্ড প্রোফাইলের সাথে যুক্ত হবে।</p>
                    <Button size="sm" variant="outline" className="w-full" onClick={async () => {
                      if (!user) return;
                      const canonName = selected.name;
                      const canonPhone = selected.phone;
                      // If a deactivated customer exists with same phone, reactivate it instead of creating a new one
                      if (selected.phone) {
                        const { data: existing } = await supabase.from("customers")
                          .select("id").eq("user_id", user.id).eq("phone", selected.phone).maybeSingle();
                        if (existing?.id) {
                          const { error } = await supabase.from("customers").update({ active: true, name: canonName }).eq("id", existing.id);
                          if (error) return toast.error(error.message);
                        } else {
                          const { error } = await supabase.from("customers").insert({
                            user_id: user.id, name: canonName, phone: canonPhone, active: true,
                          });
                          if (error) return toast.error(error.message);
                        }
                      } else {
                        const { error } = await supabase.from("customers").insert({
                          user_id: user.id, name: canonName, phone: null, active: true,
                        });
                        if (error) return toast.error(error.message);
                      }
                      // Canonicalize past sales: update all matching sales (by phone or name) to canonical name/phone
                      const saleIds = selected.sales.map((x) => x.id);
                      if (saleIds.length) {
                        await supabase.from("shop_sales")
                          .update({ customer_name: canonName, customer_phone: canonPhone })
                          .in("id", saleIds);
                      }
                      toast.success("রেজিস্টার্ড হয়েছে — পুরানো বিক্রয় যুক্ত হয়েছে");
                      setSelected(null);
                      load();
                    }}>
                      <UserPlus className="h-3 w-3 mr-1" /> রেজিস্টার্ড গ্রাহক হিসেবে সংরক্ষণ
                    </Button>
                  </Card>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => { if (!o) setEditing(null); }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>গ্রাহক এডিট</DialogTitle></DialogHeader>
          {editing && (
            <CustomerForm
              userId={user?.id ?? ""}
              initial={editing}
              onSaved={() => { setEditing(null); setSelected(null); load(); }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!saleFor} onOpenChange={(o) => { if (!o) setSaleFor(null); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>নতুন বিক্রয় — {saleFor?.name}</DialogTitle></DialogHeader>
          {saleFor && user && (
            <NewSaleForm
              userId={user.id}
              products={products}
              initialCustomer={{ id: saleFor.id ?? null, name: saleFor.name, phone: saleFor.phone ?? "" }}
              onSaved={(r) => { setSaleFor(null); if (r) setReceipt(r); load(); }}
            />
          )}
        </DialogContent>
      </Dialog>

      <SaleReceiptDialog open={!!receipt} onOpenChange={(o) => { if (!o) setReceipt(null); }} data={receipt} />
    </div>
  );
}

function CustomerForm({
  userId, initial, onSaved,
}: { userId: string; initial?: CustomerRow; onSaved: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [nid, setNid] = useState(initial?.nid ?? "");
  const [birthReg, setBirthReg] = useState(initial?.birth_reg ?? "");
  const [father, setFather] = useState(initial?.father_name ?? "");
  const [area, setArea] = useState(initial?.area ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const onScan = (r: NidScanResult) => {
    if (r.name) setName(r.name);
    if (r.parent_name) setFather(r.parent_name);
    if (r.nid) {
      const v = r.nid.replace(/\D/g, "");
      if (v.length >= 16) setBirthReg(v); else setNid(v);
    }
    if (r.address) setArea(r.address);
    setScanOpen(false);
    toast.success("তথ্য পূরণ হয়েছে — যাচাই করুন");
  };

  const save = async () => {
    if (!name.trim()) return toast.error("নাম দিন");
    setBusy(true);
    const payload = {
      user_id: userId,
      name: name.trim(),
      phone: phone.trim() || null,
      nid: nid.trim() || null,
      birth_reg: birthReg.trim() || null,
      father_name: father.trim() || null,
      area: area.trim() || null,
      notes: notes.trim() || null,
    };
    const { error } = initial
      ? await supabase.from("customers").update(payload).eq("id", initial.id)
      : await supabase.from("customers").insert(payload);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(initial ? "আপডেট হয়েছে" : "গ্রাহক যোগ হয়েছে");
    onSaved();
  };

  return (
    <div className="space-y-3">
      {!initial && (
        <Dialog open={scanOpen} onOpenChange={setScanOpen}>
          <DialogTrigger asChild>
            <Button type="button" variant="outline" className="w-full">
              <ScanLine className="h-4 w-4 mr-1" /> NID / জন্ম নিবন্ধন স্ক্যান করে পূরণ করুন
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>স্ক্যান করুন</DialogTitle></DialogHeader>
            <NidScanner saveToDb={false} source="shop-customer" onResult={onScan} />
          </DialogContent>
        </Dialog>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2">
          <label className="text-xs font-medium">নাম *</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-medium">মোবাইল</label>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" />
        </div>
        <div>
          <label className="text-xs font-medium">এলাকা</label>
          <Input value={area} onChange={(e) => setArea(e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-medium">NID</label>
          <Input value={nid} onChange={(e) => setNid(e.target.value)} inputMode="numeric" />
        </div>
        <div>
          <label className="text-xs font-medium">জন্ম নিবন্ধন</label>
          <Input value={birthReg} onChange={(e) => setBirthReg(e.target.value)} inputMode="numeric" />
        </div>
        <div className="col-span-2">
          <label className="text-xs font-medium">পিতা/স্বামীর নাম</label>
          <Input value={father} onChange={(e) => setFather(e.target.value)} />
        </div>
        <div className="col-span-2">
          <label className="text-xs font-medium">নোট</label>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>

      <Button onClick={save} disabled={busy} className="w-full">
        {busy ? "সংরক্ষণ…" : initial ? "আপডেট" : "সংরক্ষণ"}
      </Button>
    </div>
  );
}
