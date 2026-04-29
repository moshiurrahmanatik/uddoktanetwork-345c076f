import { createFileRoute } from "@tanstack/react-router";
import { useState, useRef, useCallback } from "react";
import { Upload, FileText, Sparkles, CheckCircle2, X } from "lucide-react";
import { voterStore, useVoterStore } from "@/lib/voter-store";

export const Route = createFileRoute("/upload")({
  component: UploadPage,
});

type UploadJob = {
  id: string;
  name: string;
  progress: number;
  stage: "uploading" | "extracting" | "done";
  voterCount?: number;
};

function UploadPage() {
  const [dragOver, setDragOver] = useState(false);
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploads = useVoterStore((s) => s.uploads);

  const processFile = useCallback((file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const job: UploadJob = { id, name: file.name, progress: 0, stage: "uploading" };
    setJobs((prev) => [job, ...prev]);

    let p = 0;
    const interval = setInterval(() => {
      p += 4 + Math.random() * 8;
      if (p >= 50 && p < 90) {
        setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, progress: Math.min(p, 95), stage: "extracting" } : j)));
      } else if (p >= 100) {
        clearInterval(interval);
        const upload = voterStore.addUpload(file.name);
        setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, progress: 100, stage: "done", voterCount: upload.voterCount } : j)));
      } else {
        setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, progress: p } : j)));
      }
    }, 200);
  }, []);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    Array.from(e.dataTransfer.files).forEach(processFile);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Upload Voter List</h1>
        <p className="text-muted-foreground">Drop a PDF — our AI extracts and structures all voter data automatically.</p>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-12 text-center transition-all ${
          dragOver ? "border-ai bg-ai/5 scale-[1.01]" : "border-border bg-card hover:border-primary/50 hover:bg-accent/30"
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
        <div className={`mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-ai to-ai-glow text-ai-foreground shadow-ai ${dragOver ? "ai-glow" : ""}`}>
          <Upload className="h-8 w-8" />
        </div>
        <h3 className="text-lg font-semibold">Drop PDF files here</h3>
        <p className="mt-1 text-sm text-muted-foreground">or click to browse — only PDF files accepted</p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-ai/10 px-3 py-1 text-xs font-medium text-ai">
          <Sparkles className="h-3.5 w-3.5" /> AI-powered extraction
        </div>
      </div>

      {jobs.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Processing Queue</h2>
          {jobs.map((j) => (
            <div key={j.id} className="rounded-xl border border-border bg-card p-4 shadow-card">
              <div className="flex items-center gap-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${j.stage === "done" ? "bg-success/10 text-success" : "bg-ai/10 text-ai"}`}>
                  {j.stage === "done" ? <CheckCircle2 className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{j.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {j.stage === "uploading" && "Uploading…"}
                    {j.stage === "extracting" && (
                      <span className="inline-flex items-center gap-1.5 text-ai">
                        <Sparkles className="h-3 w-3 animate-pulse" /> AI Extracting Data…
                      </span>
                    )}
                    {j.stage === "done" && `Extracted ${j.voterCount} voters`}
                  </p>
                </div>
                <button
                  onClick={() => setJobs((prev) => prev.filter((x) => x.id !== j.id))}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all ${
                    j.stage === "done"
                      ? "bg-gradient-to-r from-success to-success/80"
                      : j.stage === "extracting"
                      ? "ai-shimmer shadow-ai"
                      : "bg-gradient-to-r from-primary to-primary-glow"
                  }`}
                  style={{ width: `${j.progress}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
        <h2 className="mb-4 text-lg font-semibold">Upload History</h2>
        {uploads.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No uploads yet.</p>
        ) : (
          <div className="divide-y divide-border">
            {uploads.slice(0, 8).map((u) => (
              <div key={u.id} className="flex items-center gap-3 py-3">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1 truncate text-sm">{u.fileName}</span>
                <span className="text-xs text-muted-foreground">{u.area}</span>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{u.voterCount}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
