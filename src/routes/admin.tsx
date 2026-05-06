import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { ArrowLeft, Check, X, Ban, Eye, RotateCcw, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useProfile, type Profile, type AccountStatus } from "@/hooks/use-profile";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "এডমিন প্যানেল — অ্যাকাউন্ট অনুমোদন" }],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { isAdmin, loading: pLoading, user } = useProfile();
  const [tab, setTab] = useState<AccountStatus>("pending");
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("status", tab)
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    setRows((data as Profile[]) ?? []);
    setLoading(false);
  }, [tab]);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const setStatus = async (p: Profile, status: AccountStatus, notes?: string) => {
    setBusyId(p.id);
    await supabase
      .from("profiles")
      .update({
        status,
        notes: notes ?? null,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user?.id ?? null,
      })
      .eq("id", p.id);
    setBusyId(null);
    load();
  };

  const viewProof = async (p: Profile) => {
    if (!p.payment_screenshot_url) return;
    const { data } = await supabase.storage
      .from("payment-proofs")
      .createSignedUrl(p.payment_screenshot_url, 300);
    if (data?.signedUrl) setPreview({ url: data.signedUrl, name: p.full_name ?? "প্রমাণ" });
  };

  if (pLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-destructive/40 bg-destructive/10 p-6 text-center text-destructive">
        <h2 className="text-lg font-bold">প্রবেশাধিকার নেই</h2>
        <p className="mt-1 text-sm">শুধু এডমিন এই পৃষ্ঠা দেখতে পারবেন।</p>
      </div>
    );
  }

  const tabs: { v: AccountStatus; label: string }[] = [
    { v: "pending", label: "অপেক্ষমাণ" },
    { v: "approved", label: "অনুমোদিত" },
    { v: "rejected", label: "প্রত্যাখ্যাত" },
    { v: "banned", label: "ব্যানড" },
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" /> হোম
        </Link>
        <h1 className="mt-2 flex items-center gap-2 text-2xl font-bold">
          <ShieldCheck className="h-6 w-6 text-primary" /> এডমিন প্যানেল
        </h1>
        <p className="text-sm text-muted-foreground">ইউজার আবেদন পর্যালোচনা ও ব্যবস্থাপনা</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.v}
            onClick={() => setTab(t.v)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
              tab === t.v ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">এই তালিকায় কোনো আবেদন নেই।</p>
      ) : (
        <div className="space-y-3">
          {rows.map((p) => (
            <div key={p.id} className="rounded-xl border border-border bg-card p-4 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold">{p.full_name || "(নাম নেই)"}</div>
                  <div className="text-xs text-muted-foreground">{p.email}</div>
                  <div className="mt-1 text-xs">📞 {p.phone || "—"}</div>
                  <div className="mt-1 text-xs">
                    💳 <b>{p.payment_method || "—"}</b> · ref: <code className="text-[11px]">{p.payment_reference || "—"}</code>
                  </div>
                  {p.submitted_at && (
                    <div className="mt-1 text-[11px] text-muted-foreground">
                      জমা: {new Date(p.submitted_at).toLocaleString("bn-BD")}
                    </div>
                  )}
                  {p.notes && <div className="mt-1 text-xs text-warning">নোট: {p.notes}</div>}
                </div>

                <div className="flex flex-wrap gap-2">
                  {p.payment_screenshot_url && (
                    <button
                      onClick={() => viewProof(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
                    >
                      <Eye className="h-3.5 w-3.5" /> স্ক্রিনশট
                    </button>
                  )}
                  {p.status !== "approved" && (
                    <button
                      disabled={busyId === p.id}
                      onClick={() => setStatus(p, "approved")}
                      className="inline-flex items-center gap-1 rounded-lg bg-success px-3 py-1.5 text-xs font-medium text-success-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" /> অনুমোদন
                    </button>
                  )}
                  {p.status !== "rejected" && p.status !== "banned" && (
                    <button
                      disabled={busyId === p.id}
                      onClick={() => {
                        const n = prompt("প্রত্যাখ্যানের কারণ (ঐচ্ছিক):") ?? undefined;
                        setStatus(p, "rejected", n || undefined);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" /> প্রত্যাখ্যান
                    </button>
                  )}
                  {p.status === "approved" ? (
                    <button
                      disabled={busyId === p.id}
                      onClick={() => setStatus(p, "banned", "এডমিন ব্যান করেছেন")}
                      className="inline-flex items-center gap-1 rounded-lg bg-destructive px-3 py-1.5 text-xs font-medium text-destructive-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      <Ban className="h-3.5 w-3.5" /> ব্যান
                    </button>
                  ) : p.status === "banned" ? (
                    <button
                      disabled={busyId === p.id}
                      onClick={() => setStatus(p, "approved", null as any)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> আনব্যান
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setPreview(null)}
        >
          <div className="max-h-full max-w-3xl overflow-auto rounded-xl bg-card p-2">
            <img src={preview.url} alt={preview.name} className="max-h-[80vh] w-auto rounded" />
          </div>
        </div>
      )}
    </div>
  );
}
