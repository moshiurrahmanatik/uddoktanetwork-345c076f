import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef, useCallback } from "react";
import { Upload, FileText, CheckCircle2, X, AlertCircle, ArrowRight, Database, Search } from "lucide-react";
import { ingestPdf, useVoterStore, voterStore } from "@/lib/voter-store";

export const Route = createFileRoute("/")({
  component: HomePage,
});

type UploadJob = {
  id: string;
  name: string;
  progress: number;
  stage: "uploading" | "extracting" | "done" | "error";
  voterCount?: number;
  error?: string;
};

function HomePage() {
  const [dragOver, setDragOver] = useState(false);
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const voters = useVoterStore((s) => s.voters);
  const uploads = useVoterStore((s) => s.uploads);

  const processFile = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setJobs((prev) => [{ id, name: file.name, progress: 5, stage: "uploading" }, ...prev]);

    let p = 5;
    const interval = setInterval(() => {
      p = Math.min(90, p + 3 + Math.random() * 5);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === id && j.stage !== "done" && j.stage !== "error"
            ? { ...j, progress: p, stage: p > 25 ? "extracting" : "uploading" }
            : j,
        ),
      );
    }, 180);

    try {
      const res = await ingestPdf(file);
      clearInterval(interval);
      setJobs((prev) =>
        prev.map((j) => (j.id === id ? { ...j, progress: 100, stage: "done", voterCount: res.added } : j)),
      );
    } catch (err: any) {
      clearInterval(interval);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === id ? { ...j, progress: 100, stage: "error", error: err?.message ?? "PDF পার্স করা যায়নি" } : j,
        ),
      );
    }
  }, []);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    Array.from(e.dataTransfer.files).forEach(processFile);
  };

  return (
    <div className="space-y-6">
      {/* Upload card — matches reference dashed green border */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all sm:p-14 ${
          dragOver
            ? "scale-[1.005] border-primary bg-primary/10"
            : "border-primary/40 bg-primary/5 hover:border-primary hover:bg-primary/10"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          multiple
          className="hidden"
          onChange={(e) => Array.from(e.target.files ?? []).forEach(processFile)}
        />
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary sm:h-16 sm:w-16">
          <Upload className="h-7 w-7 sm:h-8 sm:w-8" />
        </div>
        <h3 className="text-lg font-bold text-foreground sm:text-xl">পিডিএফ ফাইল টেনে আনুন অথবা ক্লিক করুন</h3>
        <p className="mt-2 text-sm text-muted-foreground">শুধুমাত্র PDF ফাইল সমর্থিত</p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-card transition-all hover:opacity-90"
        >
          <Upload className="h-4 w-4" /> ফাইল নির্বাচন করুন
        </button>
      </section>

      {/* Processing queue */}
      {jobs.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold sm:text-lg">প্রসেসিং কিউ</h2>
          {jobs.map((j) => (
            <div key={j.id} className="rounded-xl border border-border bg-card p-3 shadow-card sm:p-4">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    j.stage === "done"
                      ? "bg-success/10 text-success"
                      : j.stage === "error"
                      ? "bg-destructive/10 text-destructive"
                      : "bg-primary/10 text-primary"
                  }`}
                >
                  {j.stage === "done" ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : j.stage === "error" ? (
                    <AlertCircle className="h-5 w-5" />
                  ) : (
                    <FileText className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{j.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {j.stage === "uploading" && "ফাইল পড়া হচ্ছে…"}
                    {j.stage === "extracting" && (
                      <span className="text-primary">ভোটার তথ্য বের করা হচ্ছে…</span>
                    )}
                    {j.stage === "done" && (
                      <span className="text-success">{j.voterCount} জন ভোটার পাওয়া গেছে</span>
                    )}
                    {j.stage === "error" && <span className="text-destructive">{j.error}</span>}
                  </p>
                </div>
                <button
                  onClick={() => setJobs((prev) => prev.filter((x) => x.id !== j.id))}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
                  aria-label="বন্ধ করুন"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all ${
                    j.stage === "done"
                      ? "bg-success"
                      : j.stage === "error"
                      ? "bg-destructive/70"
                      : j.stage === "extracting"
                      ? "shimmer"
                      : "bg-primary"
                  }`}
                  style={{ width: `${j.progress}%` }}
                />
              </div>
              {j.stage === "done" && (
                <Link
                  to="/voters"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  ডাটাবেসে দেখুন <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Stats / quick links — only when there's data */}
      {voters.length > 0 && (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label="মোট ভোটার" value={voters.length.toLocaleString("bn-BD")} />
          <StatCard label="আপলোডকৃত ফাইল" value={uploads.length.toLocaleString("bn-BD")} />
          <StatCard label="এলাকা" value={new Set(voters.map((v) => v.area)).size.toLocaleString("bn-BD")} />
        </section>
      )}

      {voters.length > 0 && (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            to="/voters"
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition-all hover:border-primary/50 hover:shadow-elegant"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Search className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">ভোটার খুঁজুন</p>
              <p className="truncate text-xs text-muted-foreground">নাম, NID, ঠিকানা দিয়ে সার্চ করুন</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
          <Link
            to="/voters"
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition-all hover:border-primary/50 hover:shadow-elegant"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Database className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">সম্পূর্ণ ডাটাবেস</p>
              <p className="truncate text-xs text-muted-foreground">এলাকা অনুযায়ী ফিল্টার ও এক্সপোর্ট</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
        </section>
      )}

      {/* Upload history */}
      {uploads.length > 0 && (
        <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">আপলোড হিস্টোরি</h2>
            <button
              onClick={() => {
                if (confirm("সব ভোটার ডাটা মুছবেন?")) voterStore.clearAll();
              }}
              className="text-xs font-medium text-destructive hover:underline"
            >
              সব মুছুন
            </button>
          </div>
          <div className="divide-y divide-border">
            {uploads.map((u) => (
              <div key={u.id} className="flex items-center gap-3 py-2.5 text-sm">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{u.fileName}</span>
                <span className="hidden text-xs text-muted-foreground sm:inline">{u.area}</span>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {u.voterCount}
                </span>
                <button
                  onClick={() => voterStore.removeUpload(u.id)}
                  className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
                  aria-label="মুছুন"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-card">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold text-primary">{value}</p>
    </div>
  );
}
