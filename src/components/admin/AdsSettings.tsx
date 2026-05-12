import { useEffect, useState } from "react";
import { Megaphone, Loader2, Save, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { getSetting, setSetting } from "@/lib/app-settings";
import { DEFAULT_ADS, clearAdsConfigCache, type AdsConfig } from "@/lib/use-ads-config";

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
