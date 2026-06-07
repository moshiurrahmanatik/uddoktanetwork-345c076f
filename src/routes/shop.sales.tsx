import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, X, ShoppingCart, Printer, Pencil } from "lucide-react";
import { toast } from "sonner";
import { SaleReceiptDialog, type ReceiptData } from "@/components/SaleReceipt";
import { applyConsumableUsageForSale } from "@/lib/shop-consumables";
import { NewSaleForm } from "@/components/shop/NewSaleForm";
import { CustomerPicker, type PickedCustomer, ensureCustomerSaved } from "@/components/shop/CustomerPicker";
import { SearchableItemPicker } from "@/components/shop/SearchableItemPicker";

export const Route = createFileRoute("/shop/sales")({
  head: () => ({ meta: [{ title: "বেচাকেনা — দোকান" }] }),
  component: SalesPage,
});

type Sale = {
  id: string; sale_date: string; customer_name: string | null; customer_phone: string | null;
  subtotal: number; discount: number;
  total: number; paid: number; due: number; payment_method: string | null; notes: string | null;
};
type Product = { id: string; name: string; sell_price: number; stock: number; unit: string | null; barcode: string | null; kind: "product" | "service"; category: string | null };
type CartItem = { product_id: string | null; product_name: string; quantity: number; unit_price: number };

function SalesPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [editing, setEditing] = useState<Sale | null>(null);

  const load = async () => {
    setLoading(true);
    const [s, p] = await Promise.all([
      supabase.from("shop_sales").select("id,sale_date,customer_name,customer_phone,subtotal,discount,total,paid,due,payment_method,notes").order("created_at", { ascending: false }).limit(100),
      supabase.from("shop_products").select("id,name,sell_price,stock,unit,barcode,kind,category").eq("active", true).order("name"),
    ]);
    setSales((s.data as Sale[]) ?? []);
    setProducts((p.data as Product[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { if (user) load(); }, [user]);

  const remove = async (id: string) => {
    if (!confirm("এই বিক্রয়টি মুছবেন? স্টক ফেরত যাবে।")) return;
    const { error } = await supabase.from("shop_sales").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে"); load();
  };

  const printExisting = async (s: Sale) => {
    const { data, error } = await supabase
      .from("shop_sale_items")
      .select("product_name,quantity,unit_price")
      .eq("sale_id", s.id);
    if (error) return toast.error(error.message);
    const items = (data ?? []) as { product_name: string; quantity: number; unit_price: number }[];
    const subtotal = items.reduce((a, b) => a + Number(b.quantity) * Number(b.unit_price), 0);
    setReceiptData({
      saleId: s.id,
      date: s.sale_date,
      customerName: s.customer_name,
      customerPhone: s.customer_phone,
      items,
      subtotal,
      discount: Math.max(0, subtotal - Number(s.total)),
      total: Number(s.total),
      paid: Number(s.paid),
      due: Number(s.due),
      paymentMethod: s.payment_method,
    });
    setReceiptOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">বেচাকেনা</h1>
          <p className="text-sm text-muted-foreground">{sales.length} টি বিক্রয়</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-1" /> নতুন বিক্রি</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>নতুন বিক্রয় রসিদ</DialogTitle></DialogHeader>
            <NewSaleForm
              userId={user?.id ?? ""}
              products={products}
              onSaved={(receipt) => {
                setOpen(false);
                load();
                if (receipt) { setReceiptData(receipt); setReceiptOpen(true); }
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {loading ? <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p> : (
        <div className="space-y-2">
          {sales.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">কোনো বিক্রয় নেই।</p>}
          {sales.map((s) => (
            <Card key={s.id} className="p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-4 w-4 text-emerald-600" />
                    <p className="font-semibold truncate">{s.customer_name || "ক্যাশ গ্রাহক"}</p>
                  </div>
                  {s.customer_phone && <p className="text-xs text-muted-foreground">{s.customer_phone}</p>}
                  <p className="text-xs text-muted-foreground">{s.sale_date} • {s.payment_method}</p>
                  <div className="mt-1 flex flex-wrap gap-x-3 text-xs">
                    <span>মোট: <b>৳{Number(s.total).toLocaleString("bn-BD")}</b></span>
                    <span className="text-emerald-600">পরিশোধিত: ৳{Number(s.paid).toLocaleString("bn-BD")}</span>
                    {Number(s.due) > 0 && <span className="text-rose-600">বাকি: ৳{Number(s.due).toLocaleString("bn-BD")}</span>}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <Button size="icon" variant="ghost" onClick={() => printExisting(s)} title="রসিদ প্রিন্ট">
                    <Printer className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setEditing(s)} title="এডিট">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(s.id)}>
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <SaleReceiptDialog open={receiptOpen} onOpenChange={setReceiptOpen} data={receiptData} />
      <EditSaleDialog
        sale={editing}
        products={products}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); load(); }}
      />
    </div>
  );
}


function EditSaleDialog({ sale, products, onClose, onSaved }: { sale: Sale | null; products: Product[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("0");
  const [method, setMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<CartItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);

  useEffect(() => {
    if (!sale) return;
    setName(sale.customer_name ?? "");
    setPhone(sale.customer_phone ?? "");
    setDate(sale.sale_date);
    setDiscount(String(sale.discount ?? 0));
    setPaid(String(sale.paid ?? 0));
    setMethod(sale.payment_method ?? "cash");
    setNotes(sale.notes ?? "");
    setLoadingItems(true);
    supabase.from("shop_sale_items")
      .select("product_id,product_name,quantity,unit_price")
      .eq("sale_id", sale.id)
      .then(({ data }) => {
        setItems((data ?? []).map((it: any) => ({
          product_id: it.product_id ?? null,
          product_name: it.product_name,
          quantity: Number(it.quantity),
          unit_price: Number(it.unit_price),
        })));
        setLoadingItems(false);
      });
  }, [sale]);

  if (!sale) return null;
  const subtotal = items.reduce((s, it) => s + it.quantity * it.unit_price, 0);
  const total = subtotal - (Number(discount) || 0);
  const due = total - (Number(paid) || 0);

  const updateItem = (i: number, patch: Partial<CartItem>) =>
    setItems((c) => c.map((it, idx) => idx === i ? { ...it, ...patch } : it));
  const removeItem = (i: number) => setItems((c) => c.filter((_, idx) => idx !== i));
  const addBlank = () => setItems((c) => [...c, { product_id: null, product_name: "", quantity: 1, unit_price: 0 }]);

  const save = async () => {
    if (items.length === 0) return toast.error("কমপক্ষে একটি আইটেম রাখুন");
    if (items.some((it) => !it.product_name.trim())) return toast.error("সব আইটেমের নাম দিন");
    setBusy(true);
    const { error: uerr } = await supabase.from("shop_sales").update({
      sale_date: date,
      customer_name: name.trim() || null,
      customer_phone: phone.trim() || null,
      subtotal,
      discount: Number(discount) || 0,
      total, paid: Number(paid) || 0, due,
      payment_method: method,
      notes: notes.trim() || null,
    }).eq("id", sale.id);
    if (uerr) { setBusy(false); return toast.error(uerr.message); }

    // Replace items
    await supabase.from("shop_sale_items").delete().eq("sale_id", sale.id);
    const rows = items.map((it) => ({
      sale_id: sale.id,
      user_id: (sale as any).user_id ?? undefined,
      product_id: it.product_id,
      product_name: it.product_name.trim(),
      quantity: it.quantity,
      unit_price: it.unit_price,
      line_total: it.quantity * it.unit_price,
    }));
    // user_id is required by RLS; fetch from current sale row
    const { data: srow } = await supabase.from("shop_sales").select("user_id").eq("id", sale.id).single();
    const uid = (srow as any)?.user_id;
    const { error: ierr } = await supabase.from("shop_sale_items").insert(rows.map((r) => ({ ...r, user_id: uid })));
    setBusy(false);
    if (ierr) return toast.error(ierr.message);
    toast.success("আপডেট হয়েছে");
    onSaved();
  };

  return (
    <Dialog open={!!sale} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>বিক্রয় এডিট</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="গ্রাহকের নাম" />
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="ফোন" />
          </div>
          <div>
            <label className="text-xs font-medium">তারিখ</label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>

          <Card className="p-2 space-y-1">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold">আইটেম</p>
              <Button size="sm" variant="outline" onClick={addBlank}><Plus className="h-3 w-3 mr-1" /> কাস্টম</Button>
            </div>
            <ItemPicker products={products} onPick={(p) => setItems((c) => {
              const idx = c.findIndex((it) => it.product_id === p.id);
              if (idx >= 0) return c.map((it, i) => i === idx ? { ...it, quantity: it.quantity + 1 } : it);
              return [...c, { product_id: p.id, product_name: p.name, quantity: 1, unit_price: Number(p.sell_price) }];
            })} />
            {loadingItems ? (
              <p className="text-xs text-muted-foreground">লোড হচ্ছে…</p>
            ) : items.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-2">কোনো আইটেম নেই</p>
            ) : items.map((it, i) => (
              <div key={i} className="flex items-center gap-1 text-sm">
                <Input value={it.product_name} onChange={(e) => updateItem(i, { product_name: e.target.value })} placeholder="পণ্য/সেবা" className="flex-1 h-8" />
                <Input type="number" value={it.quantity} onChange={(e) => updateItem(i, { quantity: Number(e.target.value) || 0 })} className="w-14 h-8" />
                <span>×</span>
                <Input type="number" value={it.unit_price} onChange={(e) => updateItem(i, { unit_price: Number(e.target.value) || 0 })} className="w-20 h-8" />
                <Button size="icon" variant="ghost" onClick={() => removeItem(i)}><X className="h-3 w-3" /></Button>
              </div>
            ))}
          </Card>


          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span>সাবটোটাল</span><b>৳{subtotal.toLocaleString("bn-BD")}</b></div>
            <div className="flex justify-between items-center gap-2"><span>ছাড়</span><Input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-24 h-8 text-right" /></div>
            <div className="flex justify-between text-base"><span>মোট</span><b>৳{total.toLocaleString("bn-BD")}</b></div>
            <div className="flex justify-between items-center gap-2"><span>পরিশোধিত</span><Input type="number" value={paid} onChange={(e) => setPaid(e.target.value)} className="w-24 h-8 text-right" /></div>
            <div className="flex justify-between"><span>বাকি</span><b className={due > 0 ? "text-rose-600" : "text-emerald-600"}>৳{due.toLocaleString("bn-BD")}</b></div>
            <div className="flex gap-2 pt-1">
              {["cash", "bkash", "nagad", "card"].map((m) => (
                <button key={m} type="button" onClick={() => setMethod(m)}
                  className={`px-3 py-1 rounded-md text-xs ${method === m ? "bg-primary text-primary-foreground" : "border"}`}>{m}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs font-medium">নোট</label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <Button onClick={save} disabled={busy} className="w-full">{busy ? "সংরক্ষণ…" : "সংরক্ষণ"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NewSaleForm({ userId, products, onSaved }: { userId: string; products: Product[]; onSaved: (receipt?: ReceiptData) => void }) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [busy, setBusy] = useState(false);
  const [productPick, setProductPick] = useState("");
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [customQty, setCustomQty] = useState("1");
  const [scanOpen, setScanOpen] = useState(false);

  const addByBarcode = (code: string) => {
    const p = products.find((x) => (x.barcode ?? "").trim() === code.trim());
    if (!p) {
      toast.error(`বারকোডে কোনো পণ্য নেই: ${code}`);
      return;
    }
    setCart((c) => {
      const idx = c.findIndex((it) => it.product_id === p.id);
      if (idx >= 0) return c.map((it, i) => i === idx ? { ...it, quantity: it.quantity + 1 } : it);
      return [...c, { product_id: p.id, product_name: p.name, quantity: 1, unit_price: Number(p.sell_price) }];
    });
    toast.success(`যোগ হলো: ${p.name}`);
  };

  const addProduct = (id: string) => {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    setCart((c) => {
      const idx = c.findIndex((it) => it.product_id === p.id);
      if (idx >= 0) return c.map((it, i) => i === idx ? { ...it, quantity: it.quantity + 1 } : it);
      return [...c, { product_id: p.id, product_name: p.name, quantity: 1, unit_price: Number(p.sell_price) }];
    });
    setProductPick("");
  };

  const services = products.filter((p) => p.kind === "service");
  const stockProducts = products.filter((p) => p.kind !== "service");
  const addCustom = () => {
    if (!customName.trim() || !customPrice) return;
    setCart((c) => [...c, { product_id: null, product_name: customName.trim(), quantity: Number(customQty) || 1, unit_price: Number(customPrice) || 0 }]);
    setCustomName(""); setCustomPrice(""); setCustomQty("1");
  };
  const updateItem = (i: number, patch: Partial<CartItem>) => {
    setCart((c) => c.map((it, idx) => idx === i ? { ...it, ...patch } : it));
  };
  const remove = (i: number) => setCart((c) => c.filter((_, idx) => idx !== i));

  const subtotal = cart.reduce((s, it) => s + it.quantity * it.unit_price, 0);
  const total = subtotal - (Number(discount) || 0);
  const due = total - (Number(paid) || 0);

  const save = async () => {
    if (cart.length === 0) return toast.error("কমপক্ষে একটি আইটেম যোগ করুন");
    setBusy(true);
    const { data: sale, error } = await supabase.from("shop_sales").insert({
      user_id: userId,
      customer_name: customerName.trim() || null,
      customer_phone: customerPhone.trim() || null,
      subtotal, discount: Number(discount) || 0, total, paid: Number(paid) || 0, due,
      payment_method: paymentMethod,
    }).select("id,sale_date").single();
    if (error || !sale) { setBusy(false); return toast.error(error?.message ?? "ব্যর্থ"); }
    const items = cart.map((it) => ({
      sale_id: sale.id, user_id: userId,
      product_id: it.product_id, product_name: it.product_name,
      quantity: it.quantity, unit_price: it.unit_price, line_total: it.quantity * it.unit_price,
    }));
    const { error: ie } = await supabase.from("shop_sale_items").insert(items);
    if (ie) { setBusy(false); return toast.error(ie.message); }
    try {
      await applyConsumableUsageForSale(userId, sale.id, cart.map((it) => ({ product_id: it.product_id, quantity: it.quantity })));
    } catch { /* non-fatal */ }
    setBusy(false);
    toast.success("বিক্রয় সংরক্ষিত");
    const receipt: ReceiptData = {
      saleId: sale.id,
      date: (sale as { sale_date?: string }).sale_date ?? new Date().toISOString().slice(0, 10),
      customerName: customerName.trim() || null,
      customerPhone: customerPhone.trim() || null,
      items: cart.map((it) => ({ product_name: it.product_name, quantity: it.quantity, unit_price: it.unit_price })),
      subtotal,
      discount: Number(discount) || 0,
      total,
      paid: Number(paid) || 0,
      due,
      paymentMethod,
    };
    onSaved(receipt);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="গ্রাহকের নাম" />
        <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="ফোন" />
      </div>

      <Card className="p-3 space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold">আইটেম যোগ করুন</p>
          <Button type="button" size="sm" variant="outline" onClick={() => setScanOpen(true)}>
            <ScanLine className="h-4 w-4 mr-1" /> বারকোড
          </Button>
        </div>

        {services.length > 0 && (
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">দ্রুত সেবা</p>
            <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto">
              {services.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => addProduct(s.id)}
                  className="text-left rounded-md border bg-card hover:border-primary hover:bg-primary/5 px-2 py-1.5"
                >
                  <p className="text-xs font-medium leading-tight truncate">{s.name}</p>
                  <p className="text-[10px] text-muted-foreground">৳{s.sell_price}{s.unit ? ` / ${s.unit}` : ""}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {stockProducts.length > 0 && (
          <select value={productPick} onChange={(e) => addProduct(e.target.value)}
            className="w-full h-9 rounded-md border bg-background px-2 text-sm">
            <option value="">— তালিকা থেকে পণ্য বাছুন —</option>
            {stockProducts.map((p) => (
              <option key={p.id} value={p.id}>{p.name} (স্টক: {p.stock}) — ৳{p.sell_price}</option>
            ))}
          </select>
        )}
        <div className="flex gap-1">
          <Input value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="কাস্টম আইটেম" className="flex-1" />
          <Input value={customQty} onChange={(e) => setCustomQty(e.target.value)} placeholder="পরিমাণ" type="number" className="w-20" />
          <Input value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} placeholder="দাম" type="number" className="w-24" />
          <Button size="sm" onClick={addCustom}><Plus className="h-4 w-4" /></Button>
        </div>
      </Card>

      {cart.length > 0 && (
        <Card className="p-2 space-y-1">
          {cart.map((it, i) => (
            <div key={i} className="flex items-center gap-1 text-sm">
              <span className="flex-1 truncate">{it.product_name}</span>
              <Input type="number" value={it.quantity} onChange={(e) => updateItem(i, { quantity: Number(e.target.value) || 0 })} className="w-16 h-8" />
              <span>×</span>
              <Input type="number" value={it.unit_price} onChange={(e) => updateItem(i, { unit_price: Number(e.target.value) || 0 })} className="w-20 h-8" />
              <span className="w-20 text-right font-semibold">৳{(it.quantity * it.unit_price).toLocaleString("bn-BD")}</span>
              <Button size="icon" variant="ghost" onClick={() => remove(i)}><X className="h-3 w-3" /></Button>
            </div>
          ))}
        </Card>
      )}

      <div className="space-y-1 text-sm border-t pt-2">
        <div className="flex justify-between"><span>সাবটোটাল</span><b>৳{subtotal.toLocaleString("bn-BD")}</b></div>
        <div className="flex justify-between items-center gap-2"><span>ছাড়</span><Input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-24 h-8 text-right" /></div>
        <div className="flex justify-between text-base"><span>মোট</span><b>৳{total.toLocaleString("bn-BD")}</b></div>
        <div className="flex justify-between items-center gap-2"><span>পরিশোধিত</span><Input type="number" value={paid} onChange={(e) => setPaid(e.target.value)} className="w-24 h-8 text-right" /></div>
        <div className="flex justify-between"><span>বাকি</span><b className={due > 0 ? "text-rose-600" : "text-emerald-600"}>৳{due.toLocaleString("bn-BD")}</b></div>
        <div className="flex gap-2 pt-1">
          {["cash", "bkash", "nagad", "card"].map((m) => (
            <button key={m} type="button" onClick={() => setPaymentMethod(m)}
              className={`px-3 py-1 rounded-md text-xs ${paymentMethod === m ? "bg-primary text-primary-foreground" : "border"}`}>{m}</button>
          ))}
        </div>
      </div>

      <Button onClick={save} disabled={busy || cart.length === 0} className="w-full">
        {busy ? "সংরক্ষণ…" : "বিক্রয় সংরক্ষণ"}
      </Button>
      <BarcodeScanner open={scanOpen} onOpenChange={setScanOpen} onDetected={addByBarcode} title="পণ্য স্ক্যান করুন" />
    </div>
  );
}

function ItemPicker({ products, onPick }: { products: Product[]; onPick: (p: Product) => void }) {
  const services = products.filter((p) => p.kind === "service");
  const stock = products.filter((p) => p.kind !== "service");
  const [pick, setPick] = useState("");
  return (
    <div className="space-y-1.5">
      {services.length > 0 && (
        <div className="grid grid-cols-2 gap-1 max-h-32 overflow-y-auto">
          {services.map((s) => (
            <button key={s.id} type="button" onClick={() => onPick(s)}
              className="text-left rounded-md border bg-card hover:border-primary hover:bg-primary/5 px-2 py-1">
              <p className="text-xs font-medium leading-tight truncate">{s.name}</p>
              <p className="text-[10px] text-muted-foreground">৳{s.sell_price}</p>
            </button>
          ))}
        </div>
      )}
      {stock.length > 0 && (
        <select value={pick} onChange={(e) => { const p = stock.find((x) => x.id === e.target.value); if (p) { onPick(p); setPick(""); } }}
          className="w-full h-8 rounded-md border bg-background px-2 text-xs">
          <option value="">— তালিকা থেকে পণ্য বাছুন —</option>
          {stock.map((p) => (
            <option key={p.id} value={p.id}>{p.name} — ৳{p.sell_price}</option>
          ))}
        </select>
      )}
    </div>
  );
}
