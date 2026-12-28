import { useEffect, useMemo, useState } from "react";
import { Loader2, MapPin, Building2, Save, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useProfile, patchSharedProfile, isSuperAdminUser } from "@/hooks/use-profile";
import { LocationPicker, type LocationValue } from "@/components/LocationPicker";
import { toast } from "sonner";

const OFFICE_TYPES: { v: string; label: string }[] = [
  { v: "udc", label: "ইউনিয়ন ডিজিটাল সেন্টার (UDC)" },
  { v: "pdc", label: "পৌর ডিজিটাল সেন্টার (PDC)" },
  { v: "upazila", label: "উপজেলা সেবা কেন্দ্র" },
  { v: "city", label: "সিটি কর্পোরেশন সেবা কেন্দ্র" },
  { v: "other", label: "অন্যান্য" },
];

function isProfileComplete(p: any): boolean {
  if (!p) return false;
  if (p.account_type === "admin") return true;
  const base =
    !!(p.full_name && String(p.full_name).trim()) &&
    !!(p.phone && String(p.phone).trim()) &&
    !!(p.division && String(p.division).trim()) &&
    !!(p.district && String(p.district).trim()) &&
    !!(p.upazila && String(p.upazila).trim());
  if (!base) return false;
  if (p.profile_completed_at) return true;
  if (p.account_type === "shop" || p.account_type === "freelancer") return true;
  return (
    !!(p.org_name && String(p.org_name).trim()) &&
    !!(p.office_type && String(p.office_type).trim()) &&
    !!(p.org_district && String(p.org_district).trim()) &&
    !!(p.org_upazila && String(p.org_upazila).trim())
  );
}

export function ProfileCompletionGate() {
  const { user, profile, isAdmin, loading } = useProfile();
  const [saved, setSaved] = useState(false);
  const skip = !user || loading || isAdmin || isSuperAdminUser(user) || saved || isProfileComplete(profile);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [home, setHome] = useState<LocationValue>({ division: "", district: "", upazila: "", union: "" });
  const [village, setVillage] = useState("");
  const [orgName, setOrgName] = useState("");
  const [officeType, setOfficeType] = useState("");
  const [office, setOffice] = useState<LocationValue>({ division: "", district: "", upazila: "", union: "" });
  const [orgAddress, setOrgAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setSaved(false);
  }, [user?.id]);

  useEffect(() => {
    if (!profile) return;
    setFullName((profile as any).full_name ?? "");
    setPhone((profile as any).phone ?? "");
    setHome({
      division: (profile as any).division ?? "",
      district: (profile as any).district ?? "",
      upazila: (profile as any).upazila ?? "",
      union: (profile as any).union_name ?? "",
    });
    setVillage((profile as any).village ?? "");
    setOrgName((profile as any).org_name ?? "");
    setOfficeType((profile as any).office_type ?? "");
    setOffice({
      division: (profile as any).org_division ?? "",
      district: (profile as any).org_district ?? "",
      upazila: (profile as any).org_upazila ?? "",
      union: (profile as any).org_union ?? "",
    });
    setOrgAddress((profile as any).org_address ?? "");
  }, [profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const isUdyokta = profile?.account_type === "udyokta" || (!profile?.account_type && !skip);

  const canSubmit = useMemo(() => {
    if (!fullName.trim() || !phone.trim()) return false;
    if (!home.division || !home.district || !home.upazila) return false;
    if (isUdyokta) {
      if (!orgName.trim() || !officeType) return false;
      if (!office.district || !office.upazila) return false;
    }
    return true;
  }, [fullName, phone, home, isUdyokta, orgName, officeType, office]);

  if (skip) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setErr(null);
    try {
      const nowIso = new Date().toISOString();
      const patch: Record<string, any> = {
        id: user.id,
        user_id: user.id,
        email: profile?.email || user.email || null,
        account_type: profile?.account_type || "udyokta",
        full_name: fullName.trim(),
        phone: phone.trim(),
        division: home.division || null,
        district: home.district || null,
        upazila: home.upazila || null,
        union_name: home.union || null,
        village: village.trim() || null,
        profile_completed_at: nowIso,
      };
      if (isUdyokta) {
        patch.org_name = orgName.trim();
        patch.office_type = officeType;
        patch.org_division = office.division || null;
        patch.org_district = office.district || null;
        patch.org_upazila = office.upazila || null;
        patch.org_union = office.union || null;
        patch.org_address = orgAddress.trim() || null;
        if (profile?.status !== "approved") {
          patch.status = "pending";
          patch.submitted_at = (profile as any)?.submitted_at || nowIso;
        }
      }
      const { error } = await supabase.from("profiles").update(patch as never).eq("user_id", user.id);
      if (error) throw error;
      patchSharedProfile(patch);
      setSaved(true);
      toast.success("প্রোফাইল সম্পন্ন হয়েছে — ধন্যবাদ!");
    } catch (e: any) {
      setErr(e?.message ?? "সংরক্ষণ ব্যর্থ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 px-3 py-6 backdrop-blur">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-elegant">
        <div className="border-b border-border bg-gradient-to-br from-primary/10 to-accent/10 px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold sm:text-lg">প্রোফাইল সম্পন্ন করুন</h2>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                সেবা চালিয়ে যেতে অনুগ্রহ করে আপনার ঠিকানা{isUdyokta ? " ও অফিসের" : ""} তথ্য পূরণ করুন। এই উইন্ডো বন্ধ করা যাবে না।
              </p>
            </div>
          </div>
        </div>
        <form onSubmit={submit} className="max-h-[70vh] space-y-5 overflow-y-auto px-5 py-5">
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">ব্যক্তিগত তথ্য</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="পূর্ণ নাম" value={fullName} onChange={setFullName} required />
              <Input label="মোবাইল নম্বর" type="tel" value={phone} onChange={setPhone} required placeholder="01XXXXXXXXX" />
            </div>
          </section>
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">বাসার ঠিকানা</h3>
            <LocationPicker value={home} onChange={setHome} />
            <Input label="গ্রাম / পাড়া / বাড়ির ঠিকানা (ঐচ্ছিক)" value={village} onChange={setVillage} />
          </section>
          {isUdyokta && (
            <section className="space-y-3">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Building2 className="h-3.5 w-3.5" /> অফিসের তথ্য
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="অফিসের নাম"
                  value={orgName}
                  onChange={setOrgName}
                  required
                  placeholder="যেমন: ৩নং অমুক ইউনিয়ন ডিজিটাল সেন্টার"
                />
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">অফিসের ধরন</label>
                  <select
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    value={officeType}
                    onChange={(e) => setOfficeType(e.target.value)}
                    required
                  >
                    <option value="">— নির্বাচন —</option>
                    {OFFICE_TYPES.map((o) => (
                      <option key={o.v} value={o.v}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <LocationPicker value={office} onChange={setOffice} />
              <Input
                label="অফিসের পূর্ণ ঠিকানা (ঐচ্ছিক)"
                value={orgAddress}
                onChange={setOrgAddress}
                placeholder="পরিষদ ভবন/বাজার/হাট ইত্যাদি"
              />
            </section>
          )}
          {err && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{err}</p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={async () => {
                await supabase.auth.signOut();
                window.location.assign("/");
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              <LogOut className="h-3.5 w-3.5" /> লগআউট
            </button>
            <button
              type="submit"
              disabled={busy || !canSubmit}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {busy ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Input({
  label, value, onChange, type = "text", required, placeholder,
}: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; required?: boolean; placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">
        {label}{required && <span className="ml-0.5 text-destructive">*</span>}
      </label>
      <input
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
    </div>
  );
}
