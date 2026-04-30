import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef, useCallback } from "react";
import { Upload, FileText, Sparkles, CheckCircle2, X, AlertCircle, ArrowRight } from "lucide-react";
import { ingestPdf, useVoterStore, voterStore } from "@/lib/voter-store";

export const Route = createFileRoute("/upload")({
  component: UploadPage,
});

type UploadJob = {
  id: string;
  name: string;
  progress: number;
  stage: "uploading" | "extracting" | "done" | "error";
  voterCount?: number;
  error?: string;
};

function UploadPage() {
  const [dragOver, setDragOver] = useState(false);
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploads = useVoterStore((s) => s.uploads);

  const processFile = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const job: UploadJob = { id, name: file.name, progress: 5, stage: "uploading" };
    setJobs((prev) => [job, ...prev]);

    // Simulated progress while real parsing happens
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
        prev.map((j) =>
          j.id === id ? { ...j, progress: 100, stage: "done", voterCount: res.added } : j,
        ),
      );
    } catch (err: any) {
      clearInterval(interval);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === id
            ? { ...j, progress: 100, stage: "error", error: err?.message ?? "Failed to parse PDF" }
            : j,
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
    <div className="mx-auto w-full max-w-5xl space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Upload Voter List</h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Drop a PDF — we extract real text from your file and structure voter records automatically.
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all sm:p-12 ${
          dragOver
            ? "border-ai bg-ai/5 scale-[1.01]"
            : "border-border bg-card hover:border-primary/50 hover:bg-accent/30"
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
        <div
          className={`mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-ai to-ai-glow text-ai-foreground shadow-ai sm:mb-4 sm:h-16 sm:w-16 ${
            dragOver ? "ai-glow" : ""
          }`}
        >
          <Upload className="h-7 w-7 sm:h-8 sm:w-8" />
        </div>
        <h3 className="text-base font-semibold sm:text-lg">Drop PDF files here</h3>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">or tap to browse — only PDF files</p>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-ai/10 px-3 py-1 text-xs font-medium text-ai sm:mt-4">
          <Sparkles className="h-3.5 w-3.5" /> AI-powered extraction
        </div>
      </div>

      {jobs.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-semibold sm:text-lg">Processing Queue</h2>
          {jobs.map((j) => (
            <div key={j.id} className="rounded-xl border border-border bg-card p-3 shadow-card sm:p-4">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 ${
                    j.stage === "done"
                      ? "bg-success/10 text-success"
                      : j.stage === "error"
                      ? "bg-destructive/10 text-destructive"
                      : "bg-ai/10 text-ai"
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
                    {j.stage === "uploading" && "Reading file…"}
                    {j.stage === "extracting" && (
                      <span className="inline-flex items-center gap-1.5 text-ai">
                        <Sparkles className="h-3 w-3 animate-pulse" /> AI Extracting Data…
                      </span>
                    )}
                    {j.stage === "done" && (
                      <span className="text-success">Extracted {j.voterCount} voters</span>
                    )}
                    {j.stage === "error" && <span className="text-destructive">{j.error}</span>}
                  </p>
                </div>
                <button
                  onClick={() => setJobs((prev) => prev.filter((x) => x.id !== j.id))}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
                  aria-label="Dismiss"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all ${
                    j.stage === "done"
                      ? "bg-gradient-to-r from-success to-success/80"
                      : j.stage === "error"
                      ? "bg-destructive/70"
                      : j.stage === "extracting"
                      ? "ai-shimmer shadow-ai"
                      : "bg-gradient-to-r from-primary to-primary-glow"
                  }`}
                  style={{ width: `${j.progress}%` }}
                />
              </div>
              {j.stage === "done" && (
                <div className="mt-3">
                  <Link
                    to="/voters"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    View in database <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold sm:text-lg">Upload History</h2>
          {uploads.length > 0 && (
            <button
              onClick={() => {
                if (confirm("Clear all voter data?")) voterStore.clearAll();
              }}
              className="text-xs font-medium text-destructive hover:underline"
            >
              Clear all
            </button>
          )}
        </div>
        {uploads.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No uploads yet.</p>
        ) : (
          <div className="divide-y divide-border">
            {uploads.map((u) => (
              <div key={u.id} className="flex items-center gap-3 py-3 text-sm">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{u.fileName}</span>
                <span className="hidden text-xs text-muted-foreground sm:inline">{u.area}</span>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {u.voterCount}
                </span>
                <button
                  onClick={() => voterStore.removeUpload(u.id)}
                  className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
                  aria-label="Remove"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
