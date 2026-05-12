import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Database, HardDrive, Loader2, RefreshCw } from "lucide-react";
import { adminGetOverview } from "@/lib/admin.functions";

function fmtBytes(n: number) {
  if (!n) return "0 B";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(1)} ${u[i]}`;
}

export function AdminOverview() {
  const fn = useServerFn(adminGetOverview);
  const [refreshKey, setRefreshKey] = useState(0);
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-overview", refreshKey],
    queryFn: async () => {
      try {
        return await fn();
      } catch (e) {
        if (e instanceof Response) {
          const msg = await e.text().catch(() => e.statusText || "Request failed");
          throw new Error(`${e.status}: ${msg || e.statusText}`);
        }
        throw e;
      }
    },
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="flex justify-center p-10">
        <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
      </div>
    );
  }
  if (error) {
    return <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">{(error as Error).message}</div>;
  }
  if (!data) return null;

  const totalStorage = data.storage.reduce((a, b) => a + (b.size_bytes || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">সিস্টেম ওভারভিউ</h2>
        <button
          onClick={() => setRefreshKey((k) => k + 1)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-1.5 text-xs text-foreground hover:bg-muted"
        >
          <RefreshCw className="h-3.5 w-3.5" /> রিফ্রেশ
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Tile icon={<Database className="h-5 w-5" />} label="ডাটাবেস সাইজ" value={fmtBytes(data.db_size_bytes)} />
        <Tile icon={<HardDrive className="h-5 w-5" />} label="মোট স্টোরেজ ব্যবহার" value={fmtBytes(totalStorage)} />
        <Tile icon={<Database className="h-5 w-5" />} label="মোট টেবিল" value={data.tables.length.toLocaleString("bn-BD")} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4">
          <h3 className="mb-3 text-sm font-semibold text-foreground">টেবিল ব্যবহার</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5">টেবিল</th>
                  <th className="px-2 py-1.5 text-right">রো</th>
                  <th className="px-2 py-1.5 text-right">সাইজ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.tables.map((t) => (
                  <tr key={t.table}>
                    <td className="px-2 py-1.5 font-mono text-foreground">{t.table}</td>
                    <td className="px-2 py-1.5 text-right text-foreground">{(t.rows ?? 0).toLocaleString("bn-BD")}</td>
                    <td className="px-2 py-1.5 text-right text-foreground">{fmtBytes(t.size_bytes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <h3 className="mb-3 text-sm font-semibold text-foreground">স্টোরেজ বাকেট</h3>
          {data.storage.length === 0 ? (
            <p className="text-xs text-muted-foreground">কোনো ফাইল আপলোড হয়নি।</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5">বাকেট</th>
                  <th className="px-2 py-1.5 text-right">ফাইল</th>
                  <th className="px-2 py-1.5 text-right">সাইজ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.storage.map((s) => (
                  <tr key={s.bucket}>
                    <td className="px-2 py-1.5 font-mono text-foreground">{s.bucket}</td>
                    <td className="px-2 py-1.5 text-right text-foreground">{s.objects.toLocaleString("bn-BD")}</td>
                    <td className="px-2 py-1.5 text-right text-foreground">{fmtBytes(s.size_bytes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">
        তৈরি: {new Date(data.generated_at).toLocaleString("bn-BD")}
      </p>

      <CleanupPanel tables={data.tables.map((t) => t.table)} onDone={() => setRefreshKey((k) => k + 1)} />
    </div>
  );
}

function Tile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-gradient-to-br from-card to-muted p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <div className="mt-2 text-xl font-bold text-foreground">{value}</div>
    </div>
  );
}
