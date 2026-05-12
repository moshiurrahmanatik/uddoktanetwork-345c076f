import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { HardDrive, Trash2, AlertTriangle, Loader2, FileSpreadsheet, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useStorageStatus, formatBytes } from "@/hooks/use-storage-quota";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";

export const Route = createFileRoute("/storage")({
  component: StoragePage,
  head: () => ({ meta: [{ title: "স্টোরেজ ম্যানেজমেন্ট" }] }),
});

const TABLE_LABELS: Record<string, string> = {
  ledger_entries: "দৈনিক হিসাব",
  applications: "আবেদন",
  customers: "গ্রাহক",
  shop_sales: "বেচাকেনা",
  tax_records: "ট্যাক্স",
  birth_records: "জন্ম নিবন্ধন",
  voter_records: "ভোটার",
};

type Row = { year: number; table_name: string; rows: number };

function StoragePage() {
  return (
    <RequireAuth>
      <StorageInner />
    </RequireAuth>
  );
}

function StorageInner() {
  const { status, refresh } = useStorageStatus();
  const [breakdown, setBreakdown] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingYear, setDeletingYear] = useState<number | null>(null);

  const loadBreakdown = async () => {
    setLoading(true);
    const { data } = await supabase.rpc("get_data_breakdown");
    setBreakdown((data as unknown as Row[]) || []);
    setLoading(false);
  };

  useEffect(() => { loadBreakdown(); }, []);

  const pct = status?.ok ? Math.min(100, Math.round((status.used_bytes / Math.max(1, status.limit_bytes)) * 100)) : 0;

  const yearMap = breakdown.reduce<Record<number, Row[]>>((acc, r) => {
    (acc[r.year] = acc[r.year] || []).push(r);
    return acc;
  }, {});
  const years = Object.keys(yearMap).map(Number).sort((a, b) => b - a);
  const currentYear = new Date().getFullYear();

  const handleDeleteYear = async (year: number) => {
    setDeletingYear(year);
    const { data, error } = await supabase.rpc("delete_year_data", { _year: year });
    setDeletingYear(null);
    if (error) {
      toast.error("মুছতে ব্যর্থ: " + error.message);
      return;
    }
    const result = data as { deleted: number };
    toast.success(`${year} সালের ${result.deleted}টি রেকর্ড মুছে ফেলা হয়েছে`);
    loadBreakdown();
    refresh();
  };

  return (
    <div className="container max-w-5xl py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <HardDrive className="h-6 w-6" /> স্টোরেজ ম্যানেজমেন্ট
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          আপনার ফাইল ও ডাটার ব্যবহার দেখুন এবং পুরনো ডাটা মুছে স্থান খালি করুন।
        </p>
      </div>

      {/* Storage meter */}
      <Card>
        <CardHeader><CardTitle className="text-base">ফাইল স্টোরেজ</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {status?.ok ? (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-3xl font-bold">{formatBytes(status.used_bytes)}</span>
                <span className="text-sm text-muted-foreground">সীমা: {status.limit_mb} MB</span>
              </div>
              <Progress value={pct} className="h-3" />
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{status.file_count} ফাইল · {pct}% ব্যবহৃত</span>
                <Badge variant={pct >= 95 ? "destructive" : pct >= 80 ? "secondary" : "outline"}>
                  {pct >= 95 ? "প্রায় পূর্ণ" : pct >= 80 ? "সতর্কতা" : "স্বাভাবিক"}
                </Badge>
              </div>
              {pct >= 80 && (
                <div className="flex gap-2 items-start rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <p>স্টোরেজ পূর্ণ হওয়ার কাছাকাছি। নতুন আপলোড আটকে যেতে পারে। নিচের পুরনো বছরের ডাটা মুছে ফেলে স্থান খালি করুন।</p>
                </div>
              )}
            </>
          ) : (
            <Loader2 className="h-5 w-5 animate-spin" />
          )}
        </CardContent>
      </Card>

      {/* Limits info */}
      <Card>
        <CardHeader><CardTitle className="text-base">আপনার লিমিট</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-1.5">
          <p>• ফাইল স্টোরেজ: <strong>{status?.limit_mb ?? "—"} MB</strong> ({status?.account_type === "shop" ? "দোকান" : "উদ্যোক্তা"} অ্যাকাউন্ট)</p>
          <p>• প্রতি ফাইল সর্বোচ্চ: <strong>5 MB</strong></p>
          <p>• প্রতিটি টেবিলে রো লিমিট প্রযোজ্য (যেমন দৈনিক হিসাব ৫০০০, আবেদন ২০০০)</p>
          <p className="text-muted-foreground pt-1">লিমিট ছাড়ালে নতুন এন্ট্রি আটকে যাবে — পুরনো ডাটা মুছে স্থান খালি করুন।</p>
        </CardContent>
      </Card>

      {/* Year breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">বছর-ভিত্তিক ডাটা</CardTitle>
          <p className="text-xs text-muted-foreground">পুরনো বছরের ডাটা মুছে নতুন বছর শুরু করুন</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : years.length === 0 ? (
            <p className="text-sm text-muted-foreground">কোনো ডাটা নেই।</p>
          ) : (
            years.map((year) => {
              const rows = yearMap[year];
              const total = rows.reduce((s, r) => s + r.rows, 0);
              const isCurrent = year === currentYear;
              return (
                <div key={year} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-lg">{year}</h3>
                      {isCurrent && <Badge variant="outline">চলতি বছর</Badge>}
                      <Badge variant="secondary">{total} রেকর্ড</Badge>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="destructive" disabled={isCurrent || deletingYear === year}>
                          {deletingYear === year ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                          <span className="ml-1">{year} মুছুন</span>
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>{year} সালের ডাটা মুছবেন?</AlertDialogTitle>
                          <AlertDialogDescription>
                            {year} সালের সকল রেকর্ড ({total}টি) স্থায়ীভাবে মুছে ফেলা হবে। এই কাজ ফিরিয়ে আনা যাবে না।
                            <br /><br />
                            <strong className="text-foreground">পরামর্শ:</strong> মুছে ফেলার আগে ব্যাকআপ পেজ থেকে CSV/PDF এক্সপোর্ট করে রাখুন।
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>বাতিল</AlertDialogCancel>
                          <AlertDialogAction onClick={() => handleDeleteYear(year)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            হ্যাঁ, মুছুন
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
                    {rows.map((r) => (
                      <div key={r.table_name} className="flex justify-between bg-muted/50 rounded px-2 py-1.5">
                        <span className="text-muted-foreground">{TABLE_LABELS[r.table_name] || r.table_name}</span>
                        <span className="font-medium">{r.rows}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
