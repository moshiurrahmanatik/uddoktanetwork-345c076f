import { useState } from "react";
import { Loader2, Send, Building2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import type { Profile } from "@/hooks/use-profile";

export function ApplyForm({
  profile,
  onSubmitted,
}: {
  profile: Profile | null;
  onSubmitted: () => void;
}) {
  const { user } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [orgName, setOrgName] = useState(profile?.org_name ?? "");
  const [orgUnion, setOrgUnion] = useState(profile?.org_union ?? "");
  const [orgUpazila, setOrgUpazila] = useState(profile?.org_upazila ?? "");
  const [orgDistrict, setOrgDistrict] = useState(profile?.org_district ?? "");
  const [address, setAddress] = useState(profile?.address ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const doUpdate = async () =>
    supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        phone: phone.trim(),
        org_name: orgName.trim(),
        org_union: orgUnion.trim() || null,
        org_upazila: orgUpazila.trim() || null,
        org_district: orgDistrict.trim() || null,
        address: address.trim() || null,
        status: "pending",
        submitted_at: new Date().toISOString(),
        notes: null,
      } as any)
      .eq("user_id", user!.id);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErr(null);
    if (!orgName.trim()) {
      setErr("প্রতিষ্ঠানের নাম দিন");
      return;
    }
    setBusy(true);
    try {
      // Refresh token proactively if it's near/after expiry to avoid "JWT expired".
      const { data: sd } = await supabase.auth.getSession();
      const exp = sd.session?.expires_at ?? 0;
      const now = Math.floor(Date.now() / 1000);
      if (!sd.session || exp - now < 60) {
        await supabase.auth.refreshSession();
      }

      let { error } = await doUpdate();
      if (error) {
        const msg = (error.message || "").toLowerCase();
        const expired = msg.includes("jwt") || msg.includes("expired") || (error as any).code === "PGRST301";
        if (expired) {
          const { error: rErr } = await supabase.auth.refreshSession();
          if (rErr) {
            await supabase.auth.signOut();
            throw new Error("সেশন মেয়াদোত্তীর্ণ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।");
          }
          const retry = await doUpdate();
          if (retry.error) throw retry.error;
        } else {
          throw error;
        }
      }
      onSubmitted();
    } catch (e: any) {
      setErr(e?.message ?? "জমা দিতে সমস্যা হয়েছে");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="mx-auto max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6 shadow-card"
    >
      <div className="flex items-start gap-3">
        <div className="icon-tile h-10 w-10 shrink-0"><Building2 className="h-5 w-5" /></div>
        <div>
          <h2 className="text-xl font-bold">অ্যাকাউন্ট ভেরিফিকেশন</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            আপনি যে ইউনিয়ন/পৌরসভা/সিটি কর্পোরেশনে কাজ করেন তার তথ্য দিন। সুপার এডমিন যাচাই করে অনুমোদন দিবেন। <strong>কোনো পেমেন্ট লাগবে না।</strong>
          </p>
        </div>
      </div>

      <Field label="পূর্ণ নাম" value={fullName} onChange={setFullName} required />
      <Field label="মোবাইল নম্বর" value={phone} onChange={setPhone} required type="tel" />

      <Field
        label="প্রতিষ্ঠানের নাম"
        value={orgName}
        onChange={setOrgName}
        required
        placeholder="যেমন: ৩নং অমুক ইউনিয়ন পরিষদ / অমুক পৌরসভা"
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="ইউনিয়ন (যদি থাকে)" value={orgUnion} onChange={setOrgUnion} />
        <Field label="উপজেলা" value={orgUpazila} onChange={setOrgUpazila} />
      </div>
      <Field label="জেলা" value={orgDistrict} onChange={setOrgDistrict} />

      <div>
        <label className="text-sm font-medium">ঠিকানা (ঐচ্ছিক)</label>
        <textarea
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-lg border border-input bg-background p-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20"
          placeholder="পরিষদ ভবনের ঠিকানা"
        />
      </div>

      {err && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{err}</p>}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        ভেরিফিকেশনের জন্য জমা দিন
      </button>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-sm font-medium">{label}</label>
      <input
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
    </div>
  );
}
