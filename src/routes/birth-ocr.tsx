import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Copy, History, Loader2, ScanLine, Trash2, Baby, Printer } from "lucide-react";
import { previewBirthCertificate } from "@/lib/cert-presets";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { confirm as confirmDlg } from "@/components/ConfirmDialog";
import { NidScanner, type NidScanResult } from "@/components/nid/NidScanner";

import { formatBnDateTime } from "@/lib/utils";
export const Route = createFileRoute("/birth-ocr")({
  component: BirthOcrPage,
  head: () => ({
    meta: [
      { title: "জন্ম নিবন্ধন OCR স্ক্যানার | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "জন্ম নিবন্ধন সনদের ছবি থেকে অটো তথ্য বের করুন" },
    ],
  }),
});

type ScanRow = {
  id: string;
  name: string | null;
  parent_name: string | null;
  date_of_birth: string | null;
  nid: string | null;
  address: string | null;
  source: string | null;
  created_at: string;
};

function BirthOcrPage() {
  const [result, setResult] = useState<NidScanResult | null>(null);
  const [history, setHistory] = useState<ScanRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("nid_scans")
      .select("id,name,parent_name,date_of_birth,nid,address,source,created_at")
      .eq("source", "birth-ocr-page")
      .order("created_at", { ascending: false })
      .limit(20);
    setHistory((data as ScanRow[]) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const copyAll = (r: NidScanResult | ScanRow) => {
    const text = [
      `নাম: ${r.name || ""}`,
      `পিতা/মাতা: ${r.parent_name || ""}`,
      `জন্ম তারিখ: ${r.date_of_birth || ""}`,
      `জন্ম নিবন্ধন নম্বর: ${r.nid || ""}`,
      `ঠিকানা: ${(r as any).address || ""}`,
    ].join("\n");
    navigator.clipboard.writeText(text);
    toast.success("কপি হয়েছে");
  };

  const remove = async (id: string) => {
    if (!(await confirmDlg({ title: "মুছে ফেলবেন?", destructive: true, confirmText: "মুছুন" }))) return;
    const { error } = await supabase.from("nid_scans").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মোছা হয়েছে");
    load();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 pb-24 sm:p-6">
      <div>
        <Link to="/" className="mb-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> হোম
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white">
            <Baby className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">জন্ম নিবন্ধন OCR স্ক্যানার</h1>
            <p className="text-xs text-muted-foreground sm:text-sm">জন্ম নিবন্ধন সনদের ছবি থেকে তথ্য অটোমেটিক বের করুন</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <NidScanner
          onResult={(r) => { setResult(r); load(); }}
          source="birth-ocr-page"
          qrPurpose="birth-cert"
          singleSide
        />
      </div>

      {result && (
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">পাওয়া তথ্য</h2>
            <button
              onClick={() => copyAll(result)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              <Copy className="h-3.5 w-3.5" /> কপি
            </button>
            <button
              onClick={() => previewBirthCertificate(result as any)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20"
            >
              <Printer className="h-3.5 w-3.5" /> সনদ প্রিন্ট
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Info label="নাম" value={result.name} />
            <Info label="পিতা/মাতার নাম" value={result.parent_name} />
            <Info label="জন্ম তারিখ" value={result.date_of_birth} />
            <Info label="জন্ম নিবন্ধন নম্বর" value={result.nid} />
            <Info label="ঠিকানা" value={result.address} className="sm:col-span-2" />
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">সাম্প্রতিক স্ক্যান</h2>
        </div>
        {loading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : history.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">কোনো স্ক্যান নেই</p>
        ) : (
          <div className="divide-y divide-border">
            {history.map((h) => (
              <div key={h.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{h.name || "নামহীন"}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {h.nid ? `নম্বর: ${h.nid}` : ""}
                    {h.date_of_birth ? ` • জন্ম: ${h.date_of_birth}` : ""}
                  </div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    {formatBnDateTime(h.created_at)}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button onClick={() => previewBirthCertificate(h as any)} className="rounded-lg p-1.5 text-primary hover:bg-primary/10" aria-label="certificate" title="সরকারি জন্ম সনদ প্রিন্ট">
                    <Printer className="h-4 w-4" />
                  </button>
                  <button onClick={() => copyAll(h)} className="rounded-lg p-1.5 hover:bg-muted" aria-label="copy">
                    <Copy className="h-4 w-4" />
                  </button>
                  <button onClick={() => remove(h.id)} className="rounded-lg p-1.5 text-destructive hover:bg-destructive/10" aria-label="delete">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Info({ label, value, className = "" }: { label: string; value?: string | null; className?: string }) {
  return (
    <div className={`rounded-lg border border-border bg-background p-3 ${className}`}>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm font-semibold">{value || <span className="text-muted-foreground">—</span>}</div>
    </div>
  );
}
