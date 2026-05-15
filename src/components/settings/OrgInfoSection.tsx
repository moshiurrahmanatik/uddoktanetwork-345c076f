import { useState } from "react";
import { Building2, Plus, Trash2, Save, UserCog } from "lucide-react";
import { orgStore, useOrg, type Official } from "@/lib/org-store";
import { toast } from "sonner";

export function OrgInfoSection() {
  const org = useOrg();
  const [draftOfficial, setDraftOfficial] = useState<Official>({
    id: "", name: "", designation: "", phone: "",
  });

  const update = (patch: Partial<typeof org>) => orgStore.set(patch);

  const addOfficial = () => {
    if (!draftOfficial.name.trim() || !draftOfficial.designation.trim()) {
      toast.error("নাম ও পদবি আবশ্যক"); return;
    }
    orgStore.upsertOfficial({ ...draftOfficial, id: crypto.randomUUID() });
    setDraftOfficial({ id: "", name: "", designation: "", phone: "" });
    toast.success("কর্মকর্তা যোগ হয়েছে");
  };

  const removeOfficial = (id: string) => {
    if (!window.confirm("মুছে ফেলবেন?")) return;
    orgStore.removeOfficial(id);
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Building2 className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold">প্রতিষ্ঠানের তথ্য</h2>
          <p className="text-xs text-muted-foreground">প্রিন্ট/PDF এক্সপোর্টের হেডার, ফুটার ও কর্মকর্তা স্বাক্ষর ব্লকে ব্যবহৃত হবে</p>
        </div>
      </div>

      {/* এক্সপোর্টে যুক্ত করা অন/অফ */}
      <label className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
        <div>
          <div className="text-sm font-semibold">PDF/Excel এক্সপোর্টে প্রতিষ্ঠানের তথ্য যুক্ত করুন</div>
          <div className="text-[11px] text-muted-foreground">বন্ধ করলে সব ডাউনলোডে শুধু টাইটেল ও ডেটা থাকবে — হেডার, ফুটার, স্বাক্ষর ব্লক বাদ পড়বে।</div>
        </div>
        <input
          type="checkbox"
          checked={org.includeInExports}
          onChange={(e) => update({ includeInExports: e.target.checked })}
          className="h-5 w-5 cursor-pointer accent-primary"
        />
      </label>

      {/* মৌলিক */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="প্রতিষ্ঠানের নাম" value={org.name} onChange={(v) => update({ name: v })} placeholder="যেমন: ৩নং অমুক ইউনিয়ন পরিষদ / অমুক পৌরসভা / অমুক সিটি কর্পোরেশন" />
        <Field label="ঠিকানা" value={org.address} onChange={(v) => update({ address: v })} />
        <Field label="ইউনিয়ন" value={org.union} onChange={(v) => update({ union: v })} />
        <Field label="উপজেলা" value={org.upazila} onChange={(v) => update({ upazila: v })} />
        <Field label="জেলা" value={org.district} onChange={(v) => update({ district: v })} />
        <Field label="ফোন" value={org.phone} onChange={(v) => update({ phone: v })} />
        <Field label="ইমেইল" value={org.email} onChange={(v) => update({ email: v })} />
        <Field label="ওয়েবসাইট" value={org.website} onChange={(v) => update({ website: v })} />
        <Field label="লোগো URL (ঐচ্ছিক)" value={org.logoUrl} onChange={(v) => update({ logoUrl: v })} placeholder="https://..." />
      </div>

      {/* হেডার/ফুটার টেক্সট */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="প্রিন্ট হেডার (টপ লাইন)" value={org.printHeader} onChange={(v) => update({ printHeader: v })} placeholder="গণপ্রজাতন্ত্রী বাংলাদেশ সরকার" />
        <Field label="প্রিন্ট ফুটার" value={org.printFooter} onChange={(v) => update({ printFooter: v })} placeholder="© ২০২৫ — সকল অধিকার সংরক্ষিত" />
      </div>

      {/* কর্মকর্তা তালিকা */}
      <div className="mt-6 border-t border-border pt-4">
        <div className="mb-3 flex items-center gap-2">
          <UserCog className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">কর্মকর্তা / স্বাক্ষরকারী</h3>
        </div>

        {org.officials.length === 0 ? (
          <div className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
            চেয়ারম্যান, ইউএনও, সচিব, মেয়র — যাদের স্বাক্ষর প্রিন্টে দেখাতে চান, তাদের যোগ করুন।
          </div>
        ) : (
          <div className="space-y-2">
            {org.officials.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{o.name}</div>
                  <div className="text-xs text-muted-foreground">{o.designation}{o.phone ? ` · ${o.phone}` : ""}</div>
                </div>
                <button onClick={() => removeOfficial(o.id)} className="rounded-md p-1.5 text-destructive hover:bg-destructive/10">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input
            value={draftOfficial.name}
            onChange={(e) => setDraftOfficial((p) => ({ ...p, name: e.target.value }))}
            placeholder="নাম"
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <input
            value={draftOfficial.designation}
            onChange={(e) => setDraftOfficial((p) => ({ ...p, designation: e.target.value }))}
            placeholder="পদবি (যেমন: চেয়ারম্যান)"
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <input
            value={draftOfficial.phone ?? ""}
            onChange={(e) => setDraftOfficial((p) => ({ ...p, phone: e.target.value }))}
            placeholder="ফোন (ঐচ্ছিক)"
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </div>
        <button
          onClick={addOfficial}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus className="h-4 w-4" /> কর্মকর্তা যোগ করুন
        </button>
        <div className="mt-2 text-[11px] text-muted-foreground">
          প্রিন্টে প্রথম ৩ জনের নাম স্বাক্ষর ব্লক হিসেবে দেখা যাবে।
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-lg bg-success/10 p-2 text-xs text-success">
        <Save className="h-3.5 w-3.5" /> পরিবর্তন স্বয়ংক্রিয়ভাবে সংরক্ষিত হয়
      </div>
    </section>
  );
}

function Field({ label, value, onChange, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
      />
    </div>
  );
}
