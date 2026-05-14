import { useEffect, useState } from "react";
import { Database, Download, Loader2, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";

const TABLES = [
  "applications", "birth_records", "voter_records", "tax_records",
  "customers", "ledger_entries", "nid_scans", "uploads",
  "vgf_programs", "vgf_beneficiaries",
] as const;

const KEY = (uid: string) => `lastBackupDate:${uid}`;
export const markBackupDone = (uid: string) => {
  try { localStorage.setItem(KEY(uid), new Date().toISOString().slice(0, 10)); } catch {}
};

export function BackupReminderGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { isAdmin } = useProfile();
  const [needs, setNeeds] = useState(false);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!user || isAdmin) { setNeeds(false); return; }
    try {
      const last = localStorage.getItem(KEY(user.id));
      const today = new Date().toISOString().slice(0, 10);
      setNeeds(last !== today);
    } catch { setNeeds(false); }
  }, [user, isAdmin]);

  const exportNow = async () => {
    if (!user) return;
    setWorking(true);
    try {
      const out: any = { version: 1, exported_at: new Date().toISOString(), user_id: user.id, data: {} };
      for (const t of TABLES) {
        const { data, error } = await supabase.from(t).select("*").limit(10000);
        if (error) throw error;
        out.data[t] = data || [];
      }
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const d = new Date().toISOString().slice(0, 10);
      a.href = url; a.download = `udc-backup-${d}.json`; a.click();
      URL.revokeObjectURL(url);
      const total = Object.values(out.data).reduce((s: number, v: any) => s + (v?.length || 0), 0);
      markBackupDone(user.id);
      toast.success(`${total}টি রেকর্ড ব্যাকআপ হয়েছে — আজকের কাজ চালিয়ে যান।`);
      setNeeds(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setWorking(false); }
  };

  if (!needs) return <>{children}</>;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border-2 border-primary/40 bg-card p-6 shadow-glow sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <Database className="h-8 w-8" />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary">
            <ShieldAlert className="h-3.5 w-3.5" /> বাধ্যতামূলক
          </span>
          <h2 className="mt-3 text-xl font-extrabold sm:text-2xl">আজকের ব্যাকআপ এখনো নেওয়া হয়নি</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            আপনার সমস্ত ডেটা সুরক্ষিত রাখতে প্রতিদিন একবার ব্যাকআপ নেওয়া বাধ্যতামূলক।
            ব্যাকআপ ফাইলটি ডাউনলোড না করা পর্যন্ত অ্যাপ ব্যবহার করা যাবে না।
          </p>
          <Button onClick={exportNow} disabled={working} size="lg" className="mt-5 w-full">
            {working ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            আজকের ব্যাকআপ ডাউনলোড করুন
          </Button>
          <p className="mt-3 text-[11px] text-muted-foreground">
            ফাইলটি নিরাপদ স্থানে (Google Drive, পেনড্রাইভ ইত্যাদি) সংরক্ষণ করুন।
          </p>
        </div>
      </div>
    </div>
  );
}
