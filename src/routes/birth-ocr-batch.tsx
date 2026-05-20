import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Baby, Loader2, Upload as UploadIcon, X, Check, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/birth-ocr-batch")({
  component: BatchOcrPage,
  head: () => ({ meta: [
    { title: "জন্ম নিবন্ধন ব্যাচ OCR | উদ্যোক্তা নেটওয়ার্ক" },
    { name: "description", content: "একসাথে একাধিক জন্ম নিবন্ধন সনদ স্ক্যান করুন" },
  ]}),
});

type Item = {
  id: string;
  file: File;
  url: string;
  status: "pending" | "scanning" | "done" | "error";
  result?: any;
  error?: string;
};

function fileToDataUrl(f: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(f);
  });
}

function BatchOcrPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const arr = Array.from(files).slice(0, 50);
    const next: Item[] = [];
    for (const f of arr) {
      const url = await fileToDataUrl(f);
      next.push({ id: crypto.randomUUID(), file: f, url, status: "pending" });
    }
    setItems((p) => [...p, ...next]);
  };

  const removeItem = (id: string) => setItems((p) => p.filter((x) => x.id !== id));

  const runAll = async () => {
    setRunning(true);
    setProgress(0);
    const pendingIds = items.filter((x) => x.status === "pending" || x.status === "error").map((x) => x.id);
    let done = 0;
    for (const id of pendingIds) {
      const it = items.find((x) => x.id === id);
      if (!it) continue;
      setItems((p) => p.map((x) => (x.id === id ? { ...x, status: "scanning", error: undefined } : x)));
      try {
        const { data, error } = await supabase.functions.invoke("nid-ocr", { body: { images: [it.url] } });
        if (error) throw new Error(error.message);
        if ((data as any)?.error) throw new Error((data as any).error);
        const result = (data as any).data;

        // save to nid_scans
        const { data: u } = await supabase.auth.getUser();
        if (u?.user) {
          await supabase.from("nid_scans").insert({
            user_id: u.user.id,
            name: result?.name || null,
            parent_name: result?.parent_name || null,
            date_of_birth: result?.date_of_birth || null,
            nid: result?.nid || null,
            address: result?.address || null,
            raw: result,
            source: "birth-ocr-batch",
          });
        }
        setItems((p) => p.map((x) => (x.id === id ? { ...x, status: "done", result } : x)));
      } catch (e) {
        setItems((p) => p.map((x) => (x.id === id ? { ...x, status: "error", error: (e as Error).message } : x)));
      }
      done++;
      setProgress(Math.round((done / pendingIds.length) * 100));
    }
    setRunning(false);
    toast.success(`${done}টি স্ক্যান সম্পন্ন`);
  };

  const successCount = items.filter((x) => x.status === "done").length;
  const errorCount = items.filter((x) => x.status === "error").length;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="mb-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> হোম
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Baby className="h-6 w-6" /></div>
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">জন্ম নিবন্ধন ব্যাচ OCR</h1>
            <p className="text-xs text-muted-foreground">একসাথে একাধিক সনদ স্ক্যান করুন (সর্বোচ্চ ৫০টি)</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center shadow-card">
        <UploadIcon className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
        <p className="mb-3 text-sm text-muted-foreground">একাধিক ছবি বাছাই করুন</p>
        <input
          type="file"
          multiple
          accept="image/*"
          onChange={(e) => { addFiles(e.target.files); e.currentTarget.value = ""; }}
          className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground"
        />
      </div>

      {items.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">তালিকা ({items.length})</h2>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>সফল: {successCount}</span>
              <span>•</span>
              <span>ব্যর্থ: {errorCount}</span>
            </div>
          </div>

          {running && (
            <div className="mb-3 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {items.map((it) => (
              <div key={it.id} className="relative overflow-hidden rounded-lg border border-border bg-background">
                <img src={it.url} className="h-32 w-full object-cover" alt="" />
                <button
                  onClick={() => removeItem(it.id)}
                  disabled={running}
                  className="absolute right-1 top-1 rounded-full bg-background/80 p-1 hover:bg-destructive hover:text-destructive-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
                <div className="p-2 text-xs">
                  {it.status === "pending" && <span className="text-muted-foreground">অপেক্ষমাণ</span>}
                  {it.status === "scanning" && <span className="inline-flex items-center gap-1 text-primary"><Loader2 className="h-3 w-3 animate-spin" /> স্ক্যান…</span>}
                  {it.status === "done" && (
                    <div>
                      <span className="inline-flex items-center gap-1 text-emerald-600"><Check className="h-3 w-3" /> সম্পন্ন</span>
                      <div className="mt-1 truncate font-medium" title={it.result?.name}>{it.result?.name || "—"}</div>
                      <div className="truncate text-[10px] text-muted-foreground">{it.result?.nid || ""}</div>
                    </div>
                  )}
                  {it.status === "error" && (
                    <span className="inline-flex items-center gap-1 text-destructive" title={it.error}><AlertCircle className="h-3 w-3" /> ত্রুটি</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Button className="mt-4" onClick={runAll} disabled={running || items.length === 0}>
            {running ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
            সব স্ক্যান শুরু করুন
          </Button>
        </div>
      )}
    </div>
  );
}
