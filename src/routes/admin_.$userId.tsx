import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  ArrowLeft, KeyRound, LogIn, Loader2, Save, ShieldCheck, Trash2, UserCog,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useProfile, type Profile } from "@/hooks/use-profile";
import {
  adminDeleteUser, adminGenerateMagicLink, adminGetUserSummary,
  adminSendPasswordReset, adminSetRole, adminUpdateProfile,
} from "@/lib/admin.functions";
import { ContentBrowser } from "@/components/admin/ContentBrowser";
import { UserWorkspace } from "@/components/admin/UserWorkspace";
import { TransferDataPanel } from "@/components/admin/TransferDataPanel";

import { formatBnDateTime } from "@/lib/utils";
export const Route = createFileRoute("/admin_/$userId")({
  head: () => ({ meta: [{ title: "ইউজার ডিটেইল — সুপার এডমিন" }] }),
  component: AdminUserPage,
});

function AdminUserPage() {
  const { userId } = Route.useParams();
  const { isAdmin, loading: pLoading } = useProfile();

  if (pLoading) {
    return <div className="flex min-h-[60vh] items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-amber-400" /></div>;
  }
  if (!isAdmin) {
    return <div className="p-6 text-center text-red-400">প্রবেশাধিকার নেই</div>;
  }
  return <Inner userId={userId} />;
}

function Inner({ userId }: { userId: string }) {
  const summaryFn = useServerFn(adminGetUserSummary);
  const updateFn = useServerFn(adminUpdateProfile);
  const setRoleFn = useServerFn(adminSetRole);
  const resetFn = useServerFn(adminSendPasswordReset);
  const magicFn = useServerFn(adminGenerateMagicLink);
  const deleteFn = useServerFn(adminDeleteUser);
  const qc = useQueryClient();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [hasAdminRole, setHasAdminRole] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [form, setForm] = useState<Partial<Profile>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingProfile(true);
      const [{ data: p }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId),
      ]);
      if (cancelled) return;
      setProfile(p as Profile | null);
      setForm((p as Profile) ?? {});
      setHasAdminRole((roles ?? []).some((r: { role: string }) => r.role === "admin"));
      setLoadingProfile(false);
    })();
    return () => { cancelled = true; };
  }, [userId]);

  const summary = useQuery({
    queryKey: ["admin-user-summary", userId],
    queryFn: () => summaryFn({ data: { userId } }),
  });

  const saveM = useMutation({
    mutationFn: () => updateFn({ data: { profileId: profile!.id, patch: form as never } }),
    onSuccess: () => { toast.success("প্রোফাইল আপডেট"); qc.invalidateQueries({ queryKey: ["admin-user-summary"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const roleM = useMutation({
    mutationFn: (grant: boolean) => setRoleFn({ data: { userId, role: "admin", grant } }),
    onSuccess: (_, grant) => { setHasAdminRole(grant); toast.success(grant ? "এডমিন বানানো হয়েছে" : "এডমিন বাতিল"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetM = useMutation({
    mutationFn: () => resetFn({ data: { email: profile!.email!, redirectTo: `${window.location.origin}/reset-password` } }),
    onSuccess: (r) => {
      navigator.clipboard?.writeText(r.action_link ?? "");
      toast.success("পাসওয়ার্ড রিসেট লিংক কপি হয়েছে");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const magicM = useMutation({
    mutationFn: () => magicFn({ data: { email: profile!.email!, redirectTo: `${window.location.origin}/dashboard` } }),
    onSuccess: (r) => {
      navigator.clipboard?.writeText(r.action_link ?? "");
      toast.success("ম্যাজিক লিংক কপি হয়েছে — ব্রাউজারে খুলুন");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteM = useMutation({
    mutationFn: () => deleteFn({ data: { userId } }),
    onSuccess: () => { toast.success("অ্যাকাউন্ট ডিলিট"); window.location.href = "/admin"; },
    onError: (e: Error) => toast.error(e.message),
  });

  if (loadingProfile) {
    return <div className="p-10 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-amber-400" /></div>;
  }
  if (!profile) {
    return <div className="p-6 text-center text-muted-foreground">ইউজার পাওয়া যায়নি।</div>;
  }

  const setF = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="-mx-4 -my-6 min-h-screen bg-background px-4 py-6 text-foreground sm:-my-10 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-5">
        <Link to="/admin" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-amber-400">
          <ArrowLeft className="h-3.5 w-3.5" /> এডমিন প্যানেল
        </Link>

        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-foreground">{profile.full_name || profile.email}</h1>
              <p className="text-xs text-muted-foreground">{profile.email} · {profile.phone ?? "ফোন নেই"}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                স্ট্যাটাস: <span className="text-amber-300">{profile.status}</span>
                {summary.data && (<> · শেষ লগইন: {summary.data.last_sign_in_at ? formatBnDateTime(summary.data.last_sign_in_at) : "—"}</>)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => roleM.mutate(!hasAdminRole)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${hasAdminRole ? "bg-amber-500/20 text-amber-300" : "bg-muted text-foreground"}`}>
                <ShieldCheck className="h-3.5 w-3.5" /> {hasAdminRole ? "এডমিন বাতিল" : "এডমিন বানান"}
              </button>
              <button onClick={() => resetM.mutate()} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500/20 px-3 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-500/30">
                <KeyRound className="h-3.5 w-3.5" /> পাসওয়ার্ড রিসেট লিংক
              </button>
              <button onClick={() => magicM.mutate()} className="inline-flex items-center gap-1.5 rounded-lg bg-purple-500/20 px-3 py-2 text-xs font-semibold text-purple-300 hover:bg-purple-500/30">
                <LogIn className="h-3.5 w-3.5" /> ইমপারসোনেট (ম্যাজিক লিংক)
              </button>
              <button onClick={() => { if (confirm("পুরো অ্যাকাউন্ট মুছবেন? এটি ফেরানো যাবে না।")) deleteM.mutate(); }} className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/20 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/30">
                <Trash2 className="h-3.5 w-3.5" /> অ্যাকাউন্ট ডিলিট
              </button>
            </div>
          </div>
        </div>

        {/* Counts */}
        {summary.data && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {Object.entries(summary.data.counts).map(([k, v]) => (
              <div key={k} className="rounded-xl border border-border bg-card p-3">
                <div className="text-[11px] text-muted-foreground">{k}</div>
                <div className="text-lg font-bold text-foreground">{Number(v).toLocaleString("bn-BD")}</div>
              </div>
            ))}
          </div>
        )}

        {/* Profile editor */}
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-3 inline-flex items-center gap-2 text-base font-semibold text-foreground">
            <UserCog className="h-4 w-4" /> প্রোফাইল এডিট
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="পূর্ণ নাম"><input value={form.full_name ?? ""} onChange={setF("full_name")} className={inp} /></Field>
            <Field label="ইমেইল"><input value={form.email ?? ""} onChange={setF("email")} className={inp} /></Field>
            <Field label="ফোন"><input value={form.phone ?? ""} onChange={setF("phone")} className={inp} /></Field>
            <Field label="ঠিকানা (পুরো)"><input value={form.address ?? ""} onChange={setF("address")} className={inp} /></Field>

            <Field label="বিভাগ"><input value={form.division ?? ""} onChange={setF("division")} className={inp} /></Field>
            <Field label="জেলা"><input value={form.district ?? ""} onChange={setF("district")} className={inp} /></Field>
            <Field label="উপজেলা"><input value={form.upazila ?? ""} onChange={setF("upazila")} className={inp} /></Field>
            <Field label="ইউনিয়ন/পৌরসভা"><input value={form.union_name ?? ""} onChange={setF("union_name")} className={inp} /></Field>
            <Field label="গ্রাম/মহল্লা"><input value={form.village ?? ""} onChange={setF("village")} className={inp} /></Field>

            <Field label="অফিস/প্রতিষ্ঠানের নাম"><input value={form.org_name ?? ""} onChange={setF("org_name")} className={inp} /></Field>
            <Field label="অফিসের টাইপ">
              <select value={form.office_type ?? ""} onChange={setF("office_type")} className={inp}>
                <option value="">— নির্বাচন —</option>
                <option value="UDC">ইউনিয়ন ডিজিটাল সেন্টার (UDC)</option>
                <option value="PDC">পৌর ডিজিটাল সেন্টার (PDC)</option>
                <option value="CityCorp">সিটি কর্পোরেশন ডিজিটাল সেন্টার</option>
                <option value="Other">অন্যান্য</option>
              </select>
            </Field>
            <Field label="অফিস বিভাগ"><input value={form.org_division ?? ""} onChange={setF("org_division")} className={inp} /></Field>
            <Field label="অফিস জেলা"><input value={form.org_district ?? ""} onChange={setF("org_district")} className={inp} /></Field>
            <Field label="অফিস উপজেলা"><input value={form.org_upazila ?? ""} onChange={setF("org_upazila")} className={inp} /></Field>
            <Field label="অফিস ইউনিয়ন/পৌরসভা"><input value={form.org_union ?? ""} onChange={setF("org_union")} className={inp} /></Field>
            <Field label="অফিস ঠিকানা (বিস্তারিত)"><input value={form.org_address ?? ""} onChange={setF("org_address")} className={inp} /></Field>

            <Field label="পেমেন্ট মাধ্যম"><input value={form.payment_method ?? ""} onChange={setF("payment_method")} className={inp} /></Field>
            <Field label="পেমেন্ট রেফারেন্স"><input value={form.payment_reference ?? ""} onChange={setF("payment_reference")} className={inp} /></Field>
            <Field label="স্ট্যাটাস">
              <select value={form.status ?? "pending"} onChange={setF("status")} className={inp}>
                <option value="pending">pending</option>
                <option value="approved">approved</option>
                <option value="rejected">rejected</option>
                <option value="banned">banned</option>
              </select>
            </Field>
            <Field label="নোট"><input value={form.notes ?? ""} onChange={setF("notes")} className={inp} /></Field>
          </div>

          <button onClick={() => saveM.mutate()} disabled={saveM.isPending} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50">
            {saveM.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} সংরক্ষণ
          </button>
        </div>

        {/* Transfer all data to another account */}
        <TransferDataPanel fromUserId={userId} fromLabel={profile.full_name ?? profile.email ?? undefined} />

        {/* Full user workspace — same features as the user panel */}
        <UserWorkspace userId={userId} label={profile.full_name ?? profile.email ?? undefined} />

        {/* Raw content browser (advanced) */}
        <details className="rounded-2xl border border-border bg-card p-5">
          <summary className="cursor-pointer text-sm font-semibold text-foreground">অ্যাডভান্সড: সব টেবিল ব্রাউজ করুন</summary>
          <div className="mt-4">
            <ContentBrowser filterUserId={userId} />
          </div>
        </details>
      </div>
    </div>
  );
}

const inp = "h-9 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-amber-500";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
