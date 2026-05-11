import { useState, useRef } from "react";
import { Palette, Upload, Save, RotateCcw, Image as ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useBranding, brandingStore, uploadBrandingAsset, DEFAULT_BRANDING, type Branding } from "@/lib/branding";

export function BrandingSettings() {
  const branding = useBranding();
  const [draft, setDraft] = useState<Branding>(branding);
  const [busy, setBusy] = useState<"logo" | "favicon" | "save" | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const favInput = useRef<HTMLInputElement>(null);

  // Sync draft if remote loads after mount
  if (draft === DEFAULT_BRANDING && branding !== DEFAULT_BRANDING) {
    // initial bootstrap
  }

  const update = (patch: Partial<Branding>) => setDraft((p) => ({ ...p, ...patch }));

  const handleUpload = async (file: File, kind: "logo" | "favicon") => {
    if (!file) return;
    setBusy(kind);
    try {
      const url = await uploadBrandingAsset(file, kind);
      update(kind === "logo" ? { logoUrl: url } : { faviconUrl: url });
      toast.success(kind === "logo" ? "লোগো আপলোড সম্পন্ন" : "ফেভিকন আপলোড সম্পন্ন");
    } catch (e) {
      toast.error("আপলোড ব্যর্থ: " + ((e as Error).message || String(e)));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy("save");
    try {
      await brandingStore.saveRemote(draft);
      toast.success("ব্র্যান্ডিং সংরক্ষিত — সকল ইউজার এই পরিবর্তন দেখবে");
    } catch (e) {
      toast.error("সংরক্ষণে ব্যর্থ: " + ((e as Error).message || String(e)));
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    if (!window.confirm("ডিফল্ট ব্র্যান্ডিংয়ে ফিরে যাবেন?")) return;
    setDraft(DEFAULT_BRANDING);
    await brandingStore.saveRemote(DEFAULT_BRANDING);
    toast.success("ডিফল্টে ফেরত");
  };

  return (
    <section className="space-y-5">
      <header className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Palette className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-base font-semibold">ব্র্যান্ডিং ও পরিচিতি</h3>
          <p className="text-xs text-muted-foreground">সাইটের নাম, লোগো, ফেভিকন — সকল ইউজারের কাছে এই পরিবর্তন কার্যকর হবে।</p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="সাইটের নাম (পূর্ণ)" value={draft.siteName} onChange={(v) => update({ siteName: v })} placeholder="উদ্যোক্তা ব্যবস্থাপনা" />
        <Field label="সংক্ষিপ্ত নাম (PWA)" value={draft.shortName} onChange={(v) => update({ shortName: v })} placeholder="উদ্যোক্তা" />
        <Field label="ট্যাগলাইন" value={draft.tagline} onChange={(v) => update({ tagline: v })} placeholder="Uddokta Management" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <AssetCard
          title="ওয়েবসাইট লোগো"
          hint="হেডার ও সাইডবারে দেখা যাবে। বর্গাকার ছবি (PNG) দিন।"
          url={draft.logoUrl}
          fallback={DEFAULT_BRANDING.logoUrl}
          onPick={() => logoInput.current?.click()}
          onUrlChange={(v) => update({ logoUrl: v })}
          busy={busy === "logo"}
        />
        <AssetCard
          title="অ্যাপ আইকন / ফেভিকন"
          hint="ব্রাউজার ট্যাবে দেখা যাবে। ১৯২×১৯২ বা বড়, PNG/ICO।"
          url={draft.faviconUrl}
          fallback={DEFAULT_BRANDING.faviconUrl}
          onPick={() => favInput.current?.click()}
          onUrlChange={(v) => update({ faviconUrl: v })}
          busy={busy === "favicon"}
        />
      </div>

      <input ref={logoInput} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleUpload(f, "logo"); e.target.value = ""; }} />
      <input ref={favInput} type="file" accept="image/png,image/x-icon,image/svg+xml,image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleUpload(f, "favicon"); e.target.value = ""; }} />

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <button
          onClick={save}
          disabled={busy !== null}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} সংরক্ষণ করুন
        </button>
        <button
          onClick={reset}
          disabled={busy !== null}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-4 py-2 text-sm hover:bg-muted disabled:opacity-60"
        >
          <RotateCcw className="h-4 w-4" /> ডিফল্টে ফিরে যান
        </button>
      </div>
    </section>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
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

function AssetCard({ title, hint, url, fallback, onPick, onUrlChange, busy }: {
  title: string; hint: string; url: string; fallback: string;
  onPick: () => void; onUrlChange: (v: string) => void; busy: boolean;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-[11px] text-muted-foreground">{hint}</div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-background">
          {url ? (
            <img src={url} alt="" className="h-full w-full object-contain" onError={(e) => ((e.target as HTMLImageElement).src = fallback)} />
          ) : (
            <ImageIcon className="h-6 w-6 text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <button
            onClick={onPick}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} আপলোড
          </button>
          <input
            value={url}
            onChange={(e) => onUrlChange(e.target.value)}
            placeholder="অথবা URL বসান"
            className="w-full truncate rounded-md border border-border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
          />
        </div>
      </div>
    </div>
  );
}
