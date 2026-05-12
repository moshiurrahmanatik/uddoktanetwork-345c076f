import { useEffect, useState } from "react";
import { Loader2, Save, Smartphone, Zap, HandCoins, Plug } from "lucide-react";
import { toast } from "sonner";
import {
  loadPaymentConfig, savePaymentConfig, clearPaymentConfigCache,
  DEFAULT_PAYMENT, type PaymentConfig, type PaymentMode,
} from "@/lib/use-payment-config";

const ALL_METHODS = ["bKash", "Nagad", "Rocket", "Upay", "ব্যাংক"];

export function PaymentSettings() {
  const [cfg, setCfg] = useState<PaymentConfig>(DEFAULT_PAYMENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadPaymentConfig().then((c) => { setCfg(c); setLoading(false); });
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await savePaymentConfig(cfg);
      clearPaymentConfigCache();
      toast.success("পেমেন্ট সেটিংস সংরক্ষিত হয়েছে");
    } catch (e: any) {
      toast.error(e?.message ?? "সংরক্ষণে সমস্যা");
    } finally {
      setSaving(false);
    }
  };

  const toggleMethod = (m: string) => {
    setCfg((p) => ({
      ...p,
      methods: p.methods.includes(m) ? p.methods.filter((x) => x !== m) : [...p.methods, m],
    }));
  };

  if (loading) return <div className="flex items-center justify-center p-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-bold">পেমেন্ট মোড</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">ইউজার রিচার্জ পেজে কোন পদ্ধতি ব্যবহার করবে তা নির্ধারণ করুন।</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <ModeCard
            active={cfg.mode === "manual"}
            onClick={() => setCfg({ ...cfg, mode: "manual" })}
            icon={HandCoins}
            title="ম্যানুয়াল পেমেন্ট"
            desc="ইউজার নাম্বারে পাঠাবে → TrxID জমা দিবে → আপনি অনুমোদন করবেন।"
            badge="বর্তমানে সক্রিয়"
          />
          <ModeCard
            active={cfg.mode === "auto"}
            onClick={() => setCfg({ ...cfg, mode: "auto" })}
            icon={Zap}
            title="অটোমেটিক পেমেন্ট"
            desc="পেমেন্ট গেটওয়ে API দিয়ে তাৎক্ষণিক ব্যালেন্স যোগ। (API সংযুক্তি বাকি)"
            badge="শীঘ্রই"
          />
        </div>
      </div>

      {cfg.mode === "auto" && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-xs text-warning">
          <div className="mb-1 flex items-center gap-2 font-semibold"><Plug className="h-4 w-4" /> API সংযুক্তি প্রয়োজন</div>
          অটোমেটিক মোড সক্রিয় হলেও পেমেন্ট গেটওয়ে API (bKash/SSLCommerz/ShurjoPay ইত্যাদি) এখনো যুক্ত হয়নি। যতক্ষণ না API যুক্ত হচ্ছে, ইউজার ম্যানুয়াল ফর্ম দেখবে — তবে UI-তে "অটো প্রসেসিং শীঘ্রই আসছে" নোটিশ দেখাবে।
        </div>
      )}

      <div className="rounded-xl border border-border bg-muted/30 p-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><Smartphone className="h-4 w-4 text-primary" /> পেমেন্ট গ্রহণের তথ্য</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="পেমেন্ট নাম্বার">
            <input
              value={cfg.payment_number}
              onChange={(e) => setCfg({ ...cfg, payment_number: e.target.value })}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
              placeholder="01XXXXXXXXX"
            />
          </Field>
          <Field label="অ্যাকাউন্টের ধরন">
            <input
              value={cfg.account_type}
              onChange={(e) => setCfg({ ...cfg, account_type: e.target.value })}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
              placeholder="Personal / Send Money"
            />
          </Field>
        </div>
        <div className="mt-3">
          <Field label="ইউজারের জন্য নির্দেশনা">
            <textarea
              value={cfg.instructions}
              onChange={(e) => setCfg({ ...cfg, instructions: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </Field>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-muted/30 p-4">
        <h3 className="mb-3 text-sm font-bold">সক্রিয় পেমেন্ট মাধ্যম</h3>
        <div className="flex flex-wrap gap-2">
          {ALL_METHODS.map((m) => {
            const on = cfg.methods.includes(m);
            return (
              <button
                key={m}
                type="button"
                onClick={() => toggleMethod(m)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:border-foreground"}`}
              >
                {m}
              </button>
            );
          })}
        </div>
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} সংরক্ষণ করুন
      </button>
    </div>
  );
}

function ModeCard({ active, onClick, icon: Icon, title, desc, badge }: { active: boolean; onClick: () => void; icon: any; title: string; desc: string; badge?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative rounded-2xl border p-4 text-left transition ${active ? "border-primary bg-primary/10 shadow-card" : "border-border bg-card hover:border-foreground/30"}`}
    >
      {badge && <span className="absolute right-3 top-3 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">{badge}</span>}
      <div className={`mb-2 flex h-10 w-10 items-center justify-center rounded-xl ${active ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="text-sm font-bold">{title}</div>
      <div className="mt-1 text-xs text-muted-foreground">{desc}</div>
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium">{label}</label>
      {children}
    </div>
  );
}
