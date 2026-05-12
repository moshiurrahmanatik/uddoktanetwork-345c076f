import { useEffect, useRef, useState } from "react";
import { Megaphone, Loader2, Save, ExternalLink, Upload, Trash2, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { getSetting, setSetting } from "@/lib/app-settings";
import { DEFAULT_ADS, clearAdsConfigCache, type AdsConfig, type AdBanner } from "@/lib/use-ads-config";
import { supabase } from "@/integrations/supabase/client";

export function AdsSettings() {
  const [cfg, setCfg] = useState<AdsConfig>(DEFAULT_ADS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const v = await getSetting<Partial<AdsConfig>>("ads_config");
      setCfg({ ...DEFAULT_ADS, ...(v ?? {}) });
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await setSetting("ads_config", cfg);
      clearAdsConfigCache();
      toast.success("বিজ্ঞাপন সেটিংস সংরক্ষিত");
    } catch (e: any) {
      toast.error(e.message || "সংরক্ষণ ব্যর্থ");
    } finally {
      setSaving(false);
    }
  };

  const update = <K extends keyof AdsConfig>(k: K, v: AdsConfig[K]) =>
    setCfg((p) => ({ ...p, [k]: v }));

  if (loading) {
    return <div className="p-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Megaphone className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="text-base font-bold">বিজ্ঞাপন (Google AdSense / Custom)</h3>
          <p className="text-xs text-muted-foreground">
            ওয়েবসাইটে স্বয়ংক্রিয়ভাবে বিজ্ঞাপন দেখিয়ে আয় করুন। AdSense বা কাস্টম HTML স্ক্রিপ্ট ব্যবহার করতে পারেন।
          </p>
        </div>
      </div>

      <label className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-4">
        <div>
          <div className="text-sm font-semibold">বিজ্ঞাপন চালু রাখুন</div>
          <div className="text-xs text-muted-foreground">বন্ধ থাকলে কোথাও কোনো বিজ্ঞাপন দেখা যাবে না।</div>
        </div>
        <input
          type="checkbox"
          checked={cfg.enabled}
          onChange={(e) => update("enabled", e.target.checked)}
          className="h-5 w-5 accent-primary"
        />
      </label>

      <label className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-4">
        <div>
          <div className="text-sm font-semibold">এডমিনদের জন্য বিজ্ঞাপন লুকান</div>
          <div className="text-xs text-muted-foreground">এডমিন অ্যাকাউন্টে লগইন থাকলে বিজ্ঞাপন দেখাবে না।</div>
        </div>
        <input
          type="checkbox"
          checked={cfg.hide_for_admin}
          onChange={(e) => update("hide_for_admin", e.target.checked)}
          className="h-5 w-5 accent-primary"
        />
      </label>

      <label className="flex items-center justify-between rounded-xl border-2 border-dashed border-amber-500/50 bg-amber-500/10 p-4">
        <div>
          <div className="text-sm font-semibold text-amber-700 dark:text-amber-300">টেস্ট / প্রিভিউ মোড</div>
          <div className="text-xs text-amber-700/80 dark:text-amber-300/80">
            চালু থাকলে রিয়েল বিজ্ঞাপনের বদলে প্রতিটি স্লটে চিহ্নিত প্লেসহোল্ডার বক্স দেখাবে — লেআউট যাচাই করতে সুবিধা হবে। AdSense ইম্প্রেশন গণনা হবে না।
          </div>
        </div>
        <input
          type="checkbox"
          checked={cfg.test_mode}
          onChange={(e) => update("test_mode", e.target.checked)}
          className="h-5 w-5 accent-amber-500"
        />
      </label>

      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold">Google AdSense</div>
          <a
            href="https://www.google.com/adsense"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            AdSense ড্যাশবোর্ড <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <Field label="Publisher ID (ca-pub-XXXXXXXXXXXX)">
          <input
            value={cfg.adsense_client}
            onChange={(e) => update("adsense_client", e.target.value.trim())}
            placeholder="ca-pub-1234567890123456"
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="হেডার Slot ID">
            <input value={cfg.slot_header} onChange={(e) => update("slot_header", e.target.value.trim())} placeholder="1234567890" className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary" />
          </Field>
          <Field label="ফুটার Slot ID">
            <input value={cfg.slot_footer} onChange={(e) => update("slot_footer", e.target.value.trim())} placeholder="1234567890" className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary" />
          </Field>
          <Field label="সাইডবার Slot ID">
            <input value={cfg.slot_sidebar} onChange={(e) => update("slot_sidebar", e.target.value.trim())} placeholder="1234567890" className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary" />
          </Field>
          <Field label="ইন-পেজ Slot ID">
            <input value={cfg.slot_inline} onChange={(e) => update("slot_inline", e.target.value.trim())} placeholder="1234567890" className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary" />
          </Field>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="text-sm font-bold">কাস্টম HTML / স্ক্রিপ্ট (Media.net, PropellerAds, ইত্যাদি)</div>
        <p className="text-xs text-muted-foreground">
          এখানে যেকোনো বিজ্ঞাপন নেটওয়ার্কের HTML/Script কোড পেস্ট করুন। দিলে এটি AdSense slot এর পরিবর্তে দেখাবে।
        </p>
        <Field label="হেডার কাস্টম কোড">
          <textarea
            value={cfg.custom_html_header}
            onChange={(e) => update("custom_html_header", e.target.value)}
            rows={4}
            placeholder='<script src="..."></script>'
            className="w-full rounded-lg border border-border bg-background p-3 text-xs font-mono outline-none focus:border-primary"
          />
        </Field>
        <Field label="ফুটার কাস্টম কোড">
          <textarea
            value={cfg.custom_html_footer}
            onChange={(e) => update("custom_html_footer", e.target.value)}
            rows={4}
            placeholder='<script src="..."></script>'
            className="w-full rounded-lg border border-border bg-background p-3 text-xs font-mono outline-none focus:border-primary"
          />
        </Field>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-primary" />
          <div className="text-sm font-bold">ছবি / GIF বিজ্ঞাপন (সরাসরি আপলোড)</div>
        </div>
        <p className="text-xs text-muted-foreground">
          প্রতিটি স্লটের জন্য ছবি বা GIF আপলোড করুন। কাস্টম HTML এর পর, AdSense এর আগে এটি দেখাবে। ক্লিকে নির্ধারিত লিংকে যাবে।
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <BannerEditor label="হেডার ব্যানার" value={cfg.banner_header} onChange={(b) => update("banner_header", b)} />
          <BannerEditor label="ফুটার ব্যানার" value={cfg.banner_footer} onChange={(b) => update("banner_footer", b)} />
          <BannerEditor label="সাইডবার ব্যানার" value={cfg.banner_sidebar} onChange={(b) => update("banner_sidebar", b)} />
          <BannerEditor label="ইন-পেজ ব্যানার" value={cfg.banner_inline} onChange={(b) => update("banner_inline", b)} />
        </div>
      </div>

      <PreviewPanel cfg={cfg} />

      <div className="flex justify-end">
        <button
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          সংরক্ষণ করুন
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function PreviewPanel({ cfg }: { cfg: AdsConfig }) {
  const placements: Array<{ k: "header" | "footer" | "sidebar" | "inline"; label: string; slot: string; custom?: string }> = [
    { k: "header", label: "হেডার", slot: cfg.slot_header, custom: cfg.custom_html_header },
    { k: "footer", label: "ফুটার", slot: cfg.slot_footer, custom: cfg.custom_html_footer },
    { k: "sidebar", label: "সাইডবার", slot: cfg.slot_sidebar },
    { k: "inline", label: "ইন-পেজ", slot: cfg.slot_inline },
  ];
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-1 text-sm font-bold">লাইভ প্রিভিউ</div>
      <p className="mb-3 text-xs text-muted-foreground">
        নিচের বক্সগুলো বর্তমান (অসংরক্ষিত) সেটিংস অনুযায়ী রেন্ডার হচ্ছে। কাস্টম HTML থাকলে তা সরাসরি, না থাকলে AdSense স্লট তথ্য দেখাবে।
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {placements.map((p) => {
          const hasCustom = !!(p.custom && p.custom.trim());
          const hasSlot = !!(cfg.adsense_client && p.slot);
          const ok = hasCustom || hasSlot;
          return (
            <div key={p.k} className="rounded-lg border border-border bg-muted/20 p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-xs font-bold">{p.label}</div>
                <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                  ok ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "bg-destructive/15 text-destructive"
                }`}>
                  {hasCustom ? "Custom HTML" : hasSlot ? "AdSense Slot" : "কনফিগার করা হয়নি"}
                </span>
              </div>
              {hasCustom ? (
                <div className="overflow-hidden rounded border border-border/60 bg-background"
                     dangerouslySetInnerHTML={{ __html: p.custom! }} />
              ) : hasSlot ? (
                <div className="rounded border-2 border-dashed border-primary/40 bg-primary/5 p-4 text-center">
                  <div className="text-[11px] font-semibold text-primary">AdSense Preview</div>
                  <div className="mt-1 text-[10px] text-muted-foreground break-all">
                    {cfg.adsense_client} / {p.slot}
                  </div>
                </div>
              ) : (
                <div className="rounded border-2 border-dashed border-destructive/40 p-4 text-center text-[11px] text-destructive">
                  Slot ID বা কাস্টম কোড দিন
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!cfg.test_mode && (
        <p className="mt-3 text-[11px] text-muted-foreground">
          💡 সাইটের আসল লেআউটে দেখতে চাইলে উপরে <b>টেস্ট মোড</b> চালু করে সংরক্ষণ করুন, তারপর হোম পেজে যান।
        </p>
      )}
    </div>
  );
}


function BannerEditor({ label, value, onChange }: { label: string; value: AdBanner; onChange: (b: AdBanner) => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    if (file.size > 3 * 1024 * 1024) {
      toast.error("ফাইল ৩ MB এর বেশি হতে পারবে না");
      return;
    }
    setBusy(true);
    try {
      const ext = (file.name.split(".").pop() || "png").toLowerCase();
      const path = `ads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from("developer-assets").upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      const { data } = supabase.storage.from("developer-assets").getPublicUrl(path);
      onChange({ ...value, image_url: data.publicUrl });
      toast.success("আপলোড সম্পন্ন");
    } catch (e: any) {
      toast.error(e.message || "আপলোড ব্যর্থ");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold">{label}</div>
        {value.image_url && (
          <button
            type="button"
            onClick={() => onChange({ image_url: "", link_url: "", alt: "" })}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-3 w-3" /> মুছুন
          </button>
        )}
      </div>

      {value.image_url ? (
        <img src={value.image_url} alt={value.alt || ""} className="h-24 w-full rounded border border-border object-cover" />
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="flex h-24 w-full items-center justify-center gap-2 rounded border-2 border-dashed border-border bg-background text-xs text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          ছবি / GIF আপলোড করুন
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }}
      />

      <input
        value={value.link_url}
        onChange={(e) => onChange({ ...value, link_url: e.target.value })}
        placeholder="ক্লিকের লিংক (https://...)"
        className="h-9 w-full rounded border border-border bg-background px-2 text-xs outline-none focus:border-primary"
      />
      <input
        value={value.alt}
        onChange={(e) => onChange({ ...value, alt: e.target.value })}
        placeholder="Alt টেক্সট (SEO)"
        className="h-9 w-full rounded border border-border bg-background px-2 text-xs outline-none focus:border-primary"
      />
    </div>
  );
}
