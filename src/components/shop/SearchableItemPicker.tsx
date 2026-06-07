import { useMemo, useState, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Plus } from "lucide-react";

export type PickerProduct = {
  id: string;
  name: string;
  sell_price: number;
  unit?: string | null;
  kind?: "product" | "service";
  category?: string | null;
};

export type PickedItem = {
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  extra_consumables?: { consumable_id: string; quantity: number }[];
};

/** Searchable product/service picker + custom item entry. Calls onAdd with new item. */
export function SearchableItemPicker({
  products,
  onAdd,
}: {
  products: PickerProduct[];
  onAdd: (item: PickedItem) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [customPrice, setCustomPrice] = useState("");
  const [customQty, setCustomQty] = useState("1");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return products.slice(0, 50);
    return products
      .filter((p) =>
        p.name.toLowerCase().includes(t)
        || (p.category ?? "").toLowerCase().includes(t)
      )
      .slice(0, 50);
  }, [products, q]);

  const pick = (p: PickerProduct) => {
    onAdd({
      product_id: p.id,
      product_name: p.name,
      quantity: Number(customQty) || 1,
      unit_price: Number(p.sell_price) || 0,
    });
    setQ("");
    setCustomQty("1");
    setCustomPrice("");
    setOpen(false);
  };

  const addCustom = () => {
    const name = q.trim();
    if (!name) return;
    onAdd({
      product_id: null,
      product_name: name,
      quantity: Number(customQty) || 1,
      unit_price: Number(customPrice) || 0,
    });
    setQ("");
    setCustomQty("1");
    setCustomPrice("");
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <div className="flex gap-1">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => { setQ(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            placeholder="পণ্য/সেবা খুঁজুন বা লিখে কাস্টম যোগ করুন"
            className="pl-7 h-9"
          />
        </div>
        <Input value={customQty} onChange={(e) => setCustomQty(e.target.value)} type="number"
          className="w-14 h-9" title="পরিমাণ" />
        <Input value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} type="number"
          placeholder="দাম" className="w-20 h-9" />
        <Button type="button" size="sm" onClick={addCustom} disabled={!q.trim()} title="কাস্টম যোগ">
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {open && filtered.length > 0 && (
        <div className="absolute z-30 mt-1 w-full max-h-56 overflow-y-auto rounded-md border bg-popover shadow-lg">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => pick(p)}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-accent flex justify-between gap-2"
            >
              <span className="truncate">
                {p.name}
                {p.category && <span className="text-[10px] text-muted-foreground ml-1">· {p.category}</span>}
              </span>
              <span className="text-xs font-semibold shrink-0">৳{p.sell_price}{p.unit ? `/${p.unit}` : ""}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
