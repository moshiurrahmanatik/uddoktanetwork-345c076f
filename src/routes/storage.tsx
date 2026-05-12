import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { HardDrive, Trash2, AlertTriangle, Loader2, FileSpreadsheet, FileText, Archive } from "lucide-react";
import JSZip from "jszip";
import { supabase } from "@/integrations/supabase/client";
import { useStorageStatus, formatBytes } from "@/hooks/use-storage-quota";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
  shop_expenses: "খরচ",
  tax_records: "ট্যাক্স",
  birth_records: "জন্ম নিবন্ধন",
  voter_records: "ভোটার",
  vgf_beneficiaries: "VGF উপকারভোগী",
  nid_scans: "NID স্ক্যান",
};

type Row = { year: number; table_name: string; rows: number };

function StoragePage() {
  return (
    <RequireAuth>
      <StorageInner />
    </RequireAuth>
  );
}

const csvEscape = (v: any) => {
  const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const htmlEscape = (s: any) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function tableToCsv(rows: any[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const lines = [cols.join(",")];
  for (const r of rows) lines.push(cols.map((c) => csvEscape(r[c])).join(","));
  return lines.join("\n");
}

function buildHtmlReport(year: number, data: Record<string, any[]>): string {
  const sections = Object.entries(data).map(([table, rows]) => {
    const cols = Object.keys(rows[0] || {});
    return `<h2>${htmlEscape(TABLE_LABELS[table] || table)} (${rows.length})</h2>
      <table><thead><tr>${cols.map((c) => `<th>${htmlEscape(c)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((r: any) => `<tr>${cols.map((c) => `<td>${htmlEscape(r[c])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }).join("");
  return `<!doctype html><html lang="bn"><head><meta charset="utf-8"/><title>backup-${year}</title>
    <style>
      @page{size:A4 landscape;margin:10mm}
      body{font-family:'SolaimanLipi','Noto Sans Bengali',sans-serif;font-size:10px;color:#111}
      h1{text-align:center;font-size:16px;margin:4px 0}
      h2{font-size:12px;margin:10px 0 4px;background:#e8f3ee;padding:4px 6px}
      table{width:100%;border-collapse:collapse;margin-bottom:8px;table-layout:fixed}
      th,td{border:1px solid #999;padding:3px 4px;text-align:left;word-wrap:break-word;overflow-wrap:anywhere;vertical-align:top}
      th{background:#f5f5f5;font-weight:700}
      .noprint{margin:8px 0;padding:8px 14px}
      @media print{.noprint{display:none}}
    </style></head><body>
    <h1>${year} সালের ব্যাকআপ</h1>
    <button class="noprint" onclick="window.print()">প্রিন্ট / Save as PDF</button>
    ${sections}
  </body></html>`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function StorageInner() {
  const { status, refresh } = useStorageStatus();
  const [breakdown, setBreakdown] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingYear, setDeletingYear] = useState<number | null>(null);
  const [exportingYear, setExportingYear] = useState<number | null>(null);
  const [selected, setSelected] = useState<Record<number, Set<string>>>({});

  const loadBreakdown = async () => {
    setLoading(true);
    const { data } = await supabase.rpc("get_data_breakdown");
    setBreakdown((data as unknown as Row[]) || []);
    setLoading(false);
  };

  useEffect(() => { loadBreakdown(); }, []);

  const yearMap = useMemo(() => breakdown.reduce<Record<number, Row[]>>((acc, r) => {
    (acc[r.year] = acc[r.year] || []).push(r);
    return acc;
  }, {}), [breakdown]);
  const years = useMemo(() => Object.keys(yearMap).map(Number).sort((a, b) => b - a), [yearMap]);
  const currentYear = new Date().getFullYear();

  // Initialize default selection: all tables present per year
  useEffect(() => {
    setSelected((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const y of years) {
        if (!next[y]) {
          next[y] = new Set(yearMap[y].map((r) => r.table_name));
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [years, yearMap]);

  const getSelectedTables = (year: number): string[] => {
    const set = selected[year];
    const all = yearMap[year]?.map((r) => r.table_name) || [];
    if (!set) return all;
    return all.filter((t) => set.has(t));
  };

  const toggleTable = (year: number, table: string) => {
    setSelected((prev) => {
      const cur = new Set(prev[year] || yearMap[year].map((r) => r.table_name));
      if (cur.has(table)) cur.delete(table); else cur.add(table);
      return { ...prev, [year]: cur };
    });
  };

  const toggleAll = (year: number, on: boolean) => {
    setSelected((prev) => ({
      ...prev,
      [year]: on ? new Set(yearMap[year].map((r) => r.table_name)) : new Set(),
    }));
  };

  const fetchYearData = async (year: number, tables: string[]) => {
    const start = `${year}-01-01`;
    const end = `${year + 1}-01-01`;
    const result: Record<string, any[]> = {};
    for (const t of tables) {
      const { data } = await supabase.from(t as any).select("*").gte("created_at", start).lt("created_at", end);
      if (data && data.length) result[t] = data;
    }
    return result;
  };

  const requireSelection = (year: number): string[] | null => {
    const tables = getSelectedTables(year);
    if (tables.length === 0) {
      toast.error("কমপক্ষে একটি টেবিল নির্বাচন করুন");
      return null;
    }
    return tables;
  };

  const exportCsv = async (year: number) => {
    const tables = requireSelection(year); if (!tables) return;
    setExportingYear(year);
    try {
      const data = await fetchYearData(year, tables);
      if (Object.keys(data).length === 0) { toast.info("নির্বাচিত টেবিলে কোনো ডাটা নেই"); return; }
      const parts: string[] = [`# ${year} সালের ব্যাকআপ — ${new Date().toLocaleString("bn-BD")}\n`];
      for (const [table, rows] of Object.entries(data)) {
        parts.push(`\n## ${TABLE_LABELS[table] || table} (${rows.length})`);
        parts.push(tableToCsv(rows));
      }
      downloadBlob(new Blob([parts.join("\n")], { type: "text/csv;charset=utf-8" }), `backup-${year}.csv`);
      toast.success(`${year} CSV ডাউনলোড শুরু হয়েছে`);
    } catch (e: any) {
      toast.error("CSV ব্যর্থ: " + (e?.message || e));
    } finally { setExportingYear(null); }
  };

  const exportPdf = async (year: number) => {
    const tables = requireSelection(year); if (!tables) return;
    setExportingYear(year);
    try {
      const data = await fetchYearData(year, tables);
      if (Object.keys(data).length === 0) { toast.info("নির্বাচিত টেবিলে কোনো ডাটা নেই"); return; }
      const w = window.open("", "_blank");
      if (!w) { toast.error("পপআপ অনুমতি দিন"); return; }
      w.document.write(buildHtmlReport(year, data) + `<script>setTimeout(()=>window.print(),700);</script>`);
      w.document.close();
    } catch (e: any) {
      toast.error("PDF ব্যর্থ: " + (e?.message || e));
    } finally { setExportingYear(null); }
  };

  const exportZip = async (year: number) => {
    const tables = requireSelection(year); if (!tables) return;
    setExportingYear(year);
    try {
      const data = await fetchYearData(year, tables);
      if (Object.keys(data).length === 0) { toast.info("নির্বাচিত টেবিলে কোনো ডাটা নেই"); return; }
      const zip = new JSZip();
      const folder = zip.folder(`backup-${year}`)!;
      // per-table CSVs
      for (const [table, rows] of Object.entries(data)) {
        folder.file(`csv/${table}.csv`, tableToCsv(rows));
      }
      // combined CSV
      const combined: string[] = [`# ${year} সালের ব্যাকআপ — ${new Date().toLocaleString("bn-BD")}\n`];
      for (const [table, rows] of Object.entries(data)) {
        combined.push(`\n## ${TABLE_LABELS[table] || table} (${rows.length})`);
        combined.push(tableToCsv(rows));
      }
      folder.file(`combined.csv`, combined.join("\n"));
      // printable PDF (HTML — open in browser → Save as PDF)
      folder.file(`report.html`, buildHtmlReport(year, data));
      // README
      folder.file(`README.txt`,
        `${year} সালের ব্যাকআপ\n\n` +
        `csv/ — প্রতিটি টেবিলের আলাদা CSV ফাইল\n` +
        `combined.csv — সকল টেবিল একসাথে\n` +
        `report.html — ব্রাউজারে খুলুন এবং "Save as PDF" দিন\n\n` +
        `অন্তর্ভুক্ত টেবিল:\n` +
        Object.entries(data).map(([t, rows]) => `  • ${TABLE_LABELS[t] || t}: ${rows.length} রেকর্ড`).join("\n")
      );
      const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
      downloadBlob(blob, `backup-${year}.zip`);
      toast.success(`${year} ZIP ব্যাকআপ ডাউনলোড শুরু হয়েছে`);
    } catch (e: any) {
      toast.error("ZIP ব্যর্থ: " + (e?.message || e));
    } finally { setExportingYear(null); }
  };

  const pct = status?.ok ? Math.min(100, Math.round((status.used_bytes / Math.max(1, status.limit_bytes)) * 100)) : 0;

  const handleDeleteYear = async (year: number) => {
    setDeletingYear(year);
    const { data, error } = await supabase.rpc("delete_year_data", { _year: year });
    setDeletingYear(null);
    if (error) { toast.error("মুছতে ব্যর্থ: " + error.message); return; }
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
                <div className="space-y-2">
                  <div className="flex gap-2 items-start rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <p>স্টোরেজ পূর্ণ হওয়ার কাছাকাছি। নিচের পুরনো বছরের ডাটা মুছে স্থান খালি করুন, অথবা সুপার এডমিনের কাছে আপগ্রেড অনুরোধ পাঠান।</p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={async () => {
                      const { data: { user } } = await supabase.auth.getUser();
                      if (!user) return toast.error("লগইন প্রয়োজন");
                      const { error } = await supabase.from("feedback").insert({
                        user_id: user.id,
                        email: user.email,
                        category: "other",
                        subject: "স্টোরেজ আপগ্রেড অনুরোধ",
                        message: `বর্তমান ব্যবহার: ${formatBytes(status.used_bytes)} / ${status.limit_mb} MB (${pct}%)। দয়া করে কোটা বাড়িয়ে দিন।`,
                        page_url: "/storage",
                      });
                      if (error) toast.error(error.message);
                      else toast.success("আপগ্রেড অনুরোধ পাঠানো হয়েছে — সুপার এডমিন রিভিউ করবেন");
                    }}
                  >
                    স্টোরেজ আপগ্রেডের অনুরোধ পাঠান
                  </Button>
                </div>
              )}
            </>
          ) : <Loader2 className="h-5 w-5 animate-spin" />}
        </CardContent>
      </Card>

      {/* Limits info */}
      <Card>
        <CardHeader><CardTitle className="text-base">আপনার লিমিট</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-1.5">
          <p>• ফাইল স্টোরেজ: <strong>{status?.limit_mb ?? "—"} MB</strong> ({status?.account_type === "shop" ? "দোকান" : "উদ্যোক্তা"} অ্যাকাউন্ট)</p>
          <p>• প্রতি ফাইল সর্বোচ্চ: <strong>5 MB</strong></p>
          <p>• প্রতিটি টেবিলে রো লিমিট প্রযোজ্য (যেমন দৈনিক হিসাব ৫০০০, আবেদন ২০০০)</p>
        </CardContent>
      </Card>

      {/* Year breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">বছর-ভিত্তিক ডাটা</CardTitle>
          <p className="text-xs text-muted-foreground">টেবিল বেছে নিয়ে CSV/PDF/ZIP ব্যাকআপ ডাউনলোড করুন, তারপর পুরনো বছর মুছে ফেলুন</p>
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
              const sel = selected[year] || new Set(rows.map((r) => r.table_name));
              const selCount = rows.filter((r) => sel.has(r.table_name)).length;
              const allOn = selCount === rows.length;
              const busy = exportingYear === year;
              return (
                <div key={year} className="border rounded-lg p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-lg">{year}</h3>
                      {isCurrent && <Badge variant="outline">চলতি বছর</Badge>}
                      <Badge variant="secondary">{total} রেকর্ড</Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => exportCsv(year)} disabled={busy}>
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
                        <span className="ml-1">CSV</span>
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => exportPdf(year)} disabled={busy}>
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                        <span className="ml-1">PDF</span>
                      </Button>
                      <Button size="sm" onClick={() => exportZip(year)} disabled={busy}>
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
                        <span className="ml-1">ZIP</span>
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant="destructive" disabled={isCurrent || deletingYear === year}>
                            {deletingYear === year ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            <span className="ml-1">মুছুন</span>
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>{year} সালের ডাটা মুছবেন?</AlertDialogTitle>
                            <AlertDialogDescription>
                              {year} সালের সকল রেকর্ড ({total}টি) স্থায়ীভাবে মুছে ফেলা হবে। এই কাজ ফিরিয়ে আনা যাবে না।
                              <br /><br />
                              <strong className="text-foreground">পরামর্শ:</strong> মুছে ফেলার আগে ZIP ব্যাকআপ ডাউনলোড করে রাখুন।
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
                  </div>

                  <div className="rounded-md border bg-muted/30 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">টেবিল নির্বাচন ({selCount}/{rows.length})</span>
                      <button onClick={() => toggleAll(year, !allOn)} className="text-primary hover:underline">
                        {allOn ? "সব বাদ দিন" : "সব নির্বাচন"}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {rows.map((r) => {
                        const checked = sel.has(r.table_name);
                        return (
                          <label key={r.table_name}
                            className="flex items-center gap-2 bg-background border rounded px-2 py-1.5 cursor-pointer hover:bg-accent">
                            <Checkbox checked={checked} onCheckedChange={() => toggleTable(year, r.table_name)} />
                            <span className="flex-1 text-sm">{TABLE_LABELS[r.table_name] || r.table_name}</span>
                            <span className="text-xs text-muted-foreground tabular-nums">{r.rows}</span>
                          </label>
                        );
                      })}
                    </div>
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
