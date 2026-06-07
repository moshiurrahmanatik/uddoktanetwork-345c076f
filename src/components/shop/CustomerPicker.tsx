import { useEffect, useMemo, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Search, X, UserCheck } from "lucide-react";

export type PickedCustomer = {
  id?: string | null;
  name: string;
  phone: string | null;
};

type Row = { id: string; name: string; phone: string | null };

export function CustomerPicker({
  userId,
  value,
  onChange,
}: {
  userId: string;
  value: PickedCustomer;
  onChange: (v: PickedCustomer) => void;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userId) return;
    supabase
      .from("customers")
      .select("id,name,phone")
      .eq("active", true)
      .order("name")
      .then(({ data }) => setRows((data ?? []) as Row[]));
  }, [userId]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const q = (value.name + " " + (value.phone ?? "")).trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!q) return rows.slice(0, 30);
    return rows
      .filter((r) => r.name.toLowerCase().includes(q) || (r.phone ?? "").toLowerCase().includes(q))
      .slice(0, 30);
  }, [rows, q]);

  const pick = (r: Row) => {
    onChange({ id: r.id, name: r.name, phone: r.phone });
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={value.name}
            onChange={(e) => { onChange({ ...value, id: null, name: e.target.value }); setOpen(true); }}
            onFocus={() => setOpen(true)}
            placeholder="গ্রাহকের নাম (সার্চ/নতুন)"
            className="pl-7"
          />
          {value.id && (
            <span className="absolute right-7 top-1/2 -translate-y-1/2 inline-flex items-center gap-0.5 text-[9px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded">
              <UserCheck className="h-3 w-3" /> তালিকা
            </span>
          )}
          {value.name && (
            <button type="button" onClick={() => onChange({ id: null, name: "", phone: "" })}
              className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground">
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <Input
          value={value.phone ?? ""}
          onChange={(e) => onChange({ ...value, id: null, phone: e.target.value })}
          placeholder="ফোন"
          inputMode="numeric"
        />
      </div>
      {open && filtered.length > 0 && (
        <div className="absolute z-30 mt-1 w-full max-h-56 overflow-y-auto rounded-md border bg-popover shadow-lg">
          {filtered.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => pick(r)}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-accent flex justify-between gap-2"
            >
              <span className="truncate">{r.name}</span>
              <span className="text-xs text-muted-foreground shrink-0">{r.phone ?? ""}</span>
            </button>
          ))}
        </div>
      )}
      {value.name && !value.id && (
        <p className="text-[10px] text-muted-foreground mt-0.5">নতুন গ্রাহক হিসেবে যুক্ত হবে।</p>
      )}
    </div>
  );
}

/** Save sale customer to customers table if not already registered. Returns the customer id. */
export async function ensureCustomerSaved(
  userId: string,
  c: PickedCustomer,
): Promise<string | null> {
  if (!c.name.trim()) return null;
  if (c.id) return c.id;
  // Reactivate by phone match if exists
  if (c.phone?.trim()) {
    const { data: existing } = await supabase
      .from("customers")
      .select("id,active")
      .eq("user_id", userId)
      .eq("phone", c.phone.trim())
      .maybeSingle();
    if (existing?.id) {
      if (!existing.active) {
        await supabase.from("customers").update({ active: true, name: c.name.trim() }).eq("id", existing.id);
      }
      return existing.id;
    }
  }
  const { data: ins } = await supabase
    .from("customers")
    .insert({ user_id: userId, name: c.name.trim(), phone: c.phone?.trim() || null, active: true })
    .select("id")
    .single();
  return (ins as any)?.id ?? null;
}
