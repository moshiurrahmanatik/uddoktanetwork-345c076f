import { useState } from "react";
import { X, Save, MapPin, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { WARDS, toBn, type VgfProgram, type WardLimits } from "@/lib/vgf";

export function WardLimitsModal({ program, onClose, onSaved }: { program: VgfProgram; onClose: () => void; onSaved: () => void }) {
  const [limits, setLimits] = useState<WardLimits>({ ...(program.ward_limits || {}) });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const cleaned: WardLimits = {};
    Object.entries(limits).forEach(([k, v]) => { if (v && v > 0) cleaned[k] = v; });
    const { error } = await supabase.from("vgf_programs").update({ ward_limits: cleaned }).eq("id", program.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("ওয়ার্ড সীমা সংরক্ষিত");
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-card shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            <h3 className="font-bold">ওয়ার্ড অনুযায়ী সীমা নির্ধারণ</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-muted"><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-3 p-5">
          <p className="text-xs text-muted-foreground">প্রতিটি ওয়ার্ডে সর্বোচ্চ কতজন সুবিধাভোগী থাকবে তা নির্ধারণ করুন। ০ বা ফাঁকা মানে সীমা নেই।</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {WARDS.map((w) => (
              <div key={w}>
                <label className="mb-1 block text-xs font-medium">ওয়ার্ড - {w}</label>
                <input
                  type="number"
                  min={0}
                  value={limits[w] ?? ""}
                  onChange={(e) => setLimits({ ...limits, [w]: e.target.value ? +e.target.value : 0 })}
                  placeholder="সীমা নেই"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50">বাতিল</button>
            <button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} সংরক্ষণ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WardSummary({ counts, limits }: { counts: Record<string, number>; limits: WardLimits }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const sorted = WARDS.slice().sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <MapPin className="h-4 w-4 text-primary" /> ওয়ার্ড অনুযায়ী সুবিধাভোগী
      </div>
      <div className="grid grid-cols-3 gap-x-4 gap-y-3 sm:grid-cols-6">
        {sorted.map((w) => {
          const c = counts[w] ?? 0;
          const limit = limits[w];
          const over = limit && c > limit;
          return (
            <div key={w} className={c === 0 ? "opacity-50" : ""}>
              <div className="text-xs font-semibold">ওয়ার্ড - {w}</div>
              <div className={`text-sm ${over ? "text-destructive" : "text-muted-foreground"}`}>
                {toBn(c)} জন{limit ? ` / ${toBn(limit)}` : ""}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-sm">
        <span className="font-semibold">মোট</span>
        <span className="font-bold">{toBn(total)} জন সুবিধাভোগী</span>
      </div>
    </div>
  );
}
