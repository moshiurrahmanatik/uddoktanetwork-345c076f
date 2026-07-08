import { useEffect, useState, useCallback } from "react";
import {
  Loader2, RefreshCw, Search, Trash2, Image as ImageIcon, FileText,
  Download, HardDrive, AlertTriangle, X, CheckSquare, Square,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatBytes } from "@/hooks/use-storage-quota";
import { toast } from "sonner";

import { formatBnDate } from "@/lib/utils";
type FileItem = {
  id: string;
  bucket_id: string;
  name: string;
  owner: string | null;
  created_at: string;
  updated_at: string;
  size_bytes: number;
  mime_type: string | null;
  owner_email: string | null;
  owner_name: string | null;
};

type BucketSummary = { bucket_id: string; file_count: number; size_bytes: number };

const PAGE_SIZE = 50;

const PUBLIC_BUCKETS = new Set(["mobile-uploads", "developer-assets"]);

function isImage(item: FileItem) {
  if (item.mime_type?.startsWith("image/")) return true;
  return /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(item.name);
}

function publicUrl(bucket: string, path: string) {
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export function StorageFilesBrowser() {
  const [summary, setSummary] = useState<BucketSummary[]>([]);
  const [bucket, setBucket] = useState<string>("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<FileItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<FileItem | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSummary = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_bucket_summary");
    if (error) { toast.error(error.message); return; }
    setSummary((data as unknown as BucketSummary[]) || []);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("admin_list_all_files", {
      _bucket: bucket || undefined,
      _search: search.trim() || undefined,
      _limit: PAGE_SIZE,
      _offset: page * PAGE_SIZE,
    });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    const res = data as { total: number; items: FileItem[] } | null;
    setItems(res?.items || []);
    setTotal(res?.total || 0);
    setSelected(new Set());
  }, [bucket, search, page]);

  useEffect(() => { loadSummary(); }, [loadSummary]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(0); }, [bucket, search]);

  const openPreview = async (item: FileItem) => {
    setPreview(item);
    if (PUBLIC_BUCKETS.has(item.bucket_id)) {
      setPreviewUrl(publicUrl(item.bucket_id, item.name));
    } else {
      const { data } = await supabase.storage.from(item.bucket_id).createSignedUrl(item.name, 300);
      setPreviewUrl(data?.signedUrl ?? null);
    }
  };

  const deleteFiles = async (targets: FileItem[]) => {
    if (targets.length === 0) return;
    const confirmMsg = targets.length === 1
      ? `"${targets[0].name}" মুছে ফেলা হবে — নিশ্চিত?`
      : `নির্বাচিত ${targets.length}টি ফাইল মুছে ফেলা হবে — নিশ্চিত?`;
    if (!confirm(confirmMsg)) return;

    setDeleting(true);
    const byBucket = new Map<string, string[]>();
    for (const t of targets) {
      const arr = byBucket.get(t.bucket_id) || [];
      arr.push(t.name);
      byBucket.set(t.bucket_id, arr);
    }
    let ok = 0, fail = 0;
    for (const [b, paths] of byBucket) {
      const { error } = await supabase.storage.from(b).remove(paths);
      if (error) { fail += paths.length; toast.error(`${b}: ${error.message}`); }
      else ok += paths.length;
    }
    setDeleting(false);
    if (ok > 0) toast.success(`${ok}টি ফাইল মুছে ফেলা হয়েছে`);
    if (fail === 0 && preview) setPreview(null);
    load(); loadSummary();
  };

  const toggle = (id: string) => {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id); else s.add(id);
    setSelected(s);
  };
  const toggleAll = () => {
    if (selected.size === items.length) setSelected(new Set());
    else setSelected(new Set(items.map((i) => i.id)));
  };

  const totalBytes = summary.reduce((s, b) => s + b.size_bytes, 0);
  const totalFiles = summary.reduce((s, b) => s + b.file_count, 0);
  const selectedItems = items.filter((i) => selected.has(i.id));

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <HardDrive className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-bold">সকল আপলোড ফাইল ব্রাউজার</h3>
            <p className="text-xs text-muted-foreground">
              ওয়েবসাইটের সকল বাকেটের ছবি/ডকুমেন্ট দেখুন এবং প্রয়োজনে মুছে ফেলে জায়গা খালি করুন।
            </p>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold">{formatBytes(totalBytes)}</div>
            <div className="text-[10px] text-muted-foreground">{totalFiles} ফাইল</div>
          </div>
        </div>
      </div>

      {/* Bucket filter */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setBucket("")}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
            bucket === "" ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/60"
          }`}
        >
          সব বাকেট ({totalFiles})
        </button>
        {summary.map((b) => (
          <button
            key={b.bucket_id}
            onClick={() => setBucket(b.bucket_id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              bucket === b.bucket_id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/60"
            }`}
          >
            {b.bucket_id}
            <span className="ml-1.5 rounded bg-background/30 px-1.5 py-0.5 text-[10px]">
              {b.file_count} · {formatBytes(b.size_bytes)}
            </span>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ফাইলের নাম দিয়ে সার্চ…"
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
          />
        </div>
        <button
          onClick={() => { load(); loadSummary(); }}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs hover:bg-muted"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          রিফ্রেশ
        </button>
        {selected.size > 0 && (
          <button
            onClick={() => deleteFiles(selectedItems)}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-destructive px-3 py-2 text-xs font-semibold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
          >
            {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            {selected.size}টি মুছুন
          </button>
        )}
      </div>

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {loading ? (
          <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">কোনো ফাইল নেই</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs">
                <tr>
                  <th className="w-10 p-2">
                    <button onClick={toggleAll} className="text-muted-foreground hover:text-foreground">
                      {selected.size === items.length ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                    </button>
                  </th>
                  <th className="w-12 p-2"></th>
                  <th className="p-2 text-left">ফাইল</th>
                  <th className="p-2 text-left">বাকেট</th>
                  <th className="p-2 text-left">মালিক</th>
                  <th className="p-2 text-right">সাইজ</th>
                  <th className="p-2 text-left">তারিখ</th>
                  <th className="w-20 p-2"></th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => {
                  const img = isImage(it);
                  return (
                    <tr key={it.id} className="border-t border-border hover:bg-muted/30">
                      <td className="p-2">
                        <button onClick={() => toggle(it.id)} className="text-muted-foreground hover:text-foreground">
                          {selected.has(it.id) ? <CheckSquare className="h-4 w-4 text-primary" /> : <Square className="h-4 w-4" />}
                        </button>
                      </td>
                      <td className="p-2">
                        <button
                          onClick={() => openPreview(it)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background hover:border-primary"
                        >
                          {img ? <ImageIcon className="h-4 w-4 text-primary" /> : <FileText className="h-4 w-4 text-muted-foreground" />}
                        </button>
                      </td>
                      <td className="p-2">
                        <button onClick={() => openPreview(it)} className="block max-w-[280px] truncate text-left font-medium hover:text-primary">
                          {it.name.split("/").pop()}
                        </button>
                        <div className="max-w-[280px] truncate text-[10px] text-muted-foreground">{it.name}</div>
                      </td>
                      <td className="p-2 text-xs">{it.bucket_id}</td>
                      <td className="p-2 text-xs">
                        <div className="truncate max-w-[160px]">{it.owner_name || it.owner_email || "—"}</div>
                      </td>
                      <td className="p-2 text-right text-xs tabular-nums">{formatBytes(it.size_bytes)}</td>
                      <td className="p-2 text-xs text-muted-foreground">
                        {formatBnDate(it.created_at)}
                      </td>
                      <td className="p-2">
                        <button
                          onClick={() => deleteFiles([it])}
                          disabled={deleting}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10"
                          title="মুছুন"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div>মোট {total} এর {page * PAGE_SIZE + 1}–{Math.min(total, (page + 1) * PAGE_SIZE)}</div>
          <div className="flex gap-1">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="rounded-lg border border-border px-3 py-1 hover:bg-muted disabled:opacity-50"
            >পূর্ববর্তী</button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={(page + 1) * PAGE_SIZE >= total}
              className="rounded-lg border border-border px-3 py-1 hover:bg-muted disabled:opacity-50"
            >পরবর্তী</button>
          </div>
        </div>
      )}

      {/* Preview modal */}
      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur"
          onClick={() => setPreview(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-glow"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-border p-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{preview.name.split("/").pop()}</div>
                <div className="truncate text-[10px] text-muted-foreground">
                  {preview.bucket_id} · {formatBytes(preview.size_bytes)} · {preview.owner_email || "—"}
                </div>
              </div>
              <button onClick={() => setPreview(null)} className="rounded-lg p-1 hover:bg-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-auto p-4">
              {isImage(preview) && previewUrl ? (
                <img src={previewUrl} alt={preview.name} className="mx-auto max-h-[55vh] rounded-lg" />
              ) : (
                <div className="flex flex-col items-center gap-3 py-10 text-muted-foreground">
                  <FileText className="h-12 w-12" />
                  <div className="text-xs">প্রিভিউ অনুপলব্ধ</div>
                </div>
              )}
            </div>
            <div className="flex justify-between gap-2 border-t border-border p-3">
              {previewUrl && (
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs hover:bg-muted"
                >
                  <Download className="h-3.5 w-3.5" /> ডাউনলোড
                </a>
              )}
              <button
                onClick={() => deleteFiles([preview])}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
              >
                {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-300">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>সতর্কতা: মুছে ফেলা ফাইল পুনরুদ্ধার করা যাবে না। ইউজারদের পেমেন্ট প্রমাণ বা গুরুত্বপূর্ণ ডকুমেন্ট মুছে ফেলার আগে নিশ্চিত হয়ে নিন।</div>
        </div>
      </div>
    </div>
  );
}
