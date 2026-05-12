import { useEffect, useMemo, useState } from "react";
import { Loader2, HardDrive, AlertTriangle, Search, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatBytes } from "@/hooks/use-storage-quota";
import { toast } from "sonner";

type Row = {
  user_id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  account_type: string;
  status: string;
  used_bytes: number;
  file_count: number;
  limit_mb: number;
  limit_bytes: number;
  over_quota: boolean;
  percent_used: number;
  updated_at: string | null;
};

export function StorageConsole() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "over" | "warn">("all");

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("admin_get_storage_usage");
    if (error) toast.error("লোড ব্যর্থ: " + error.message);
    setRows((data as unknown as Row[]) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "over" && !r.over_quota) return false;
      if (filter === "warn" && r.percent_used < 80) return false;
      if (!term) return true;
      return [r.email, r.full_name, r.phone].some((v) => (v || "").toLowerCase().includes(term));
    });
  }, [rows, q, filter]);

  const totals = useMemo(() => ({
    users: rows.length,
    over: rows.filter((r) => r.over_quota).length,
    warn: rows.filter((r) => r.percent_used >= 80 && !r.over_quota).length,
    bytes: rows.reduce((s, r) => s + r.used_bytes, 0),
    files: rows.reduce((s, r) => s + r.file_count, 0),
  }), [rows]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold flex items-center gap-2"><HardDrive className="h-5 w-5" /> স্টোরেজ ইউসেজ</h2>
        <Button size="sm" variant="outline" onClick={load} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-1">রিফ্রেশ</span>
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">মোট ইউজার</p><p className="text-xl font-bold">{totals.users}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">কোটা ছাড়িয়েছে</p><p className="text-xl font-bold text-destructive">{totals.over}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">৮০%+ ব্যবহার</p><p className="text-xl font-bold text-amber-600">{totals.warn}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">মোট ব্যবহৃত</p><p className="text-xl font-bold">{formatBytes(totals.bytes)}</p><p className="text-[10px] text-muted-foreground">{totals.files} ফাইল</p></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="নাম / ইমেইল / ফোন খুঁজুন" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {(["all", "warn", "over"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-md text-xs ${filter === f ? "bg-primary text-primary-foreground" : "border"}`}>
            {f === "all" ? "সব" : f === "warn" ? "৮০%+" : "কোটা ছাড়িয়েছে"}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">ইউজার তালিকা ({filtered.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></div>
          ) : filtered.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground text-center">কোনো ইউজার নেই</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs">
                  <tr>
                    <th className="text-left p-2">ইউজার</th>
                    <th className="text-left p-2">টাইপ</th>
                    <th className="text-right p-2">ব্যবহৃত</th>
                    <th className="text-right p-2">সীমা</th>
                    <th className="text-left p-2 w-[180px]">ব্যবহার %</th>
                    <th className="text-right p-2">ফাইল</th>
                    <th className="text-left p-2">স্ট্যাটাস</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.user_id} className="border-t hover:bg-muted/30">
                      <td className="p-2">
                        <div className="font-medium">{r.full_name || "—"}</div>
                        <div className="text-xs text-muted-foreground">{r.email || r.phone || r.user_id.slice(0, 8)}</div>
                      </td>
                      <td className="p-2"><Badge variant="outline">{r.account_type === "shop" ? "দোকান" : "উদ্যোক্তা"}</Badge></td>
                      <td className="p-2 text-right tabular-nums">{formatBytes(r.used_bytes)}</td>
                      <td className="p-2 text-right tabular-nums">{r.limit_mb} MB</td>
                      <td className="p-2">
                        <div className="flex items-center gap-2">
                          <Progress value={Math.min(100, r.percent_used)} className="h-1.5 flex-1" />
                          <span className={`text-xs tabular-nums w-12 text-right ${r.over_quota ? "text-destructive font-bold" : r.percent_used >= 80 ? "text-amber-600" : ""}`}>
                            {r.percent_used}%
                          </span>
                        </div>
                      </td>
                      <td className="p-2 text-right tabular-nums">{r.file_count}</td>
                      <td className="p-2">
                        {r.over_quota ? (
                          <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> অতিক্রান্ত</Badge>
                        ) : r.percent_used >= 80 ? (
                          <Badge variant="secondary">সতর্কতা</Badge>
                        ) : (
                          <Badge variant="outline">স্বাভাবিক</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
