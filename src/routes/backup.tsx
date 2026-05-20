import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Database, Download, Upload, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { confirm } from "@/components/ConfirmDialog";
import { useAuth } from "@/hooks/use-auth";
import { markBackupDone } from "@/components/BackupReminderGate";

export const Route = createFileRoute("/backup")({
  component: BackupPage,
  head: () => ({ meta: [
    { title: "ব্যাকআপ ও পুনরুদ্ধার | উদ্যোক্তা নেটওয়ার্ক" },
    { name: "description", content: "সম্পূর্ণ ডেটা ব্যাকআপ ও রিস্টোর" },
  ]}),
});

// Tables that store user data (excludes profiles, auth)
const TABLES = [
  "applications", "birth_records", "voter_records", "tax_records",
  "customers", "ledger_entries", "nid_scans", "uploads",
  "vgf_programs", "vgf_beneficiaries",
] as const;

type Bundle = {
  version: 1;
  exported_at: string;
  user_id: string;
  data: Record<string, any[]>;
};

function BackupPage() {
  const { user } = useAuth();
  const [working, setWorking] = useState<string>("");

  const exportAll = async () => {
    if (!user) return toast.error("লগইন করুন");
    setWorking("export");
    const out: Bundle = { version: 1, exported_at: new Date().toISOString(), user_id: user.id, data: {} };
    try {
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
      const total = Object.values(out.data).reduce((s, v) => s + v.length, 0);
      markBackupDone(user.id);
      toast.success(`${total}টি রেকর্ড ডাউনলোড হয়েছে`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setWorking(""); }
  };

  const importFromFile = async (file: File) => {
    if (!user) return toast.error("লগইন করুন");
    setWorking("import");
    try {
      const text = await file.text();
      const bundle = JSON.parse(text) as Bundle;
      if (bundle.version !== 1 || !bundle.data) throw new Error("অসঙ্গত ফাইল");
      if (!(await confirm({
        title: "রিস্টোর শুরু করবেন?",
        description: "বিদ্যমান রেকর্ডের পাশাপাশি নতুন রেকর্ড যোগ হবে। ডুপ্লিকেট হতে পারে। আগে ব্যাকআপ নিন।",
        destructive: true,
        confirmText: "রিস্টোর করুন",
      }))) { setWorking(""); return; }

      let total = 0;
      for (const t of TABLES) {
        const rows = bundle.data[t] || [];
        if (!rows.length) continue;
        // strip ids so RLS triggers can re-set user_id; keep other fields
        const cleaned = rows.map((r) => {
          const { id, created_at, updated_at, ...rest } = r;
          return { ...rest, user_id: user.id };
        });
        // batch insert in chunks of 500
        for (let i = 0; i < cleaned.length; i += 500) {
          const slice = cleaned.slice(i, i + 500);
          const { error } = await supabase.from(t).insert(slice);
          if (error) {
            console.warn(`[restore] ${t}:`, error.message);
            toast.error(`${t}: ${error.message}`);
          } else {
            total += slice.length;
          }
        }
      }
      toast.success(`${total}টি রেকর্ড পুনরুদ্ধার হয়েছে`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setWorking(""); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Database className="h-6 w-6" /></div>
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">ব্যাকআপ ও পুনরুদ্ধার</h1>
          <p className="text-xs text-muted-foreground">সম্পূর্ণ ডেটা JSON ফাইলে সংরক্ষণ ও ফিরিয়ে আনুন</p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-2 flex items-center gap-2 font-semibold"><Download className="h-4 w-4" /> ব্যাকআপ ডাউনলোড</h2>
        <p className="mb-3 text-sm text-muted-foreground">আপনার সব ডেটা একটি JSON ফাইলে সংরক্ষণ করুন। এটি নিরাপদ স্থানে রাখুন।</p>
        <Button onClick={exportAll} disabled={!!working}>
          {working === "export" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />}
          ব্যাকআপ ডাউনলোড করুন
        </Button>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-2 flex items-center gap-2 font-semibold"><Upload className="h-4 w-4" /> ব্যাকআপ থেকে রিস্টোর</h2>
        <p className="mb-3 text-sm text-muted-foreground">পূর্বের JSON ব্যাকআপ ফাইল আপলোড করুন। বর্তমান ডেটার সাথে যোগ হবে।</p>
        <input
          type="file"
          accept="application/json"
          disabled={!!working}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) importFromFile(f); e.currentTarget.value = ""; }}
          className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground"
        />
        {working === "import" && <div className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> রিস্টোর চলছে…</div>}
      </div>

      <div className="rounded-2xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground sm:p-5">
        <div className="mb-1 flex items-center gap-2 font-medium text-foreground"><ShieldCheck className="h-4 w-4" /> নিরাপত্তা নোট</div>
        ব্যাকআপ ফাইলে আপনার সব নাগরিক তথ্য থাকে — শেয়ার করবেন না। রিস্টোর করার আগে একটি নতুন ব্যাকআপ নিয়ে রাখুন।
      </div>
    </div>
  );
}
