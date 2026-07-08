// Reusable per-file section grid: shows each saved upload as a card.
// Clicking a card filters records to that file. Persistence is handled by the
// underlying stores (already localStorage-backed).
import { FileSpreadsheet, FileText, Folder, X, Check } from "lucide-react";

import { formatBnDateTime } from "@/lib/utils";
export type UploadCard = {
  id: string;
  fileName: string;
  uploadedAt: number;
  count: number;
  badge?: string; // optional extra label (e.g. area)
};

export function UploadSections({
  uploads,
  selectedFile,
  onSelect,
  onRemove,
  totalLabel,
  itemLabel,
  kind,
}: {
  uploads: UploadCard[];
  selectedFile: string | null;
  onSelect: (fileName: string | null) => void;
  onRemove: (id: string) => void;
  totalLabel: string;
  itemLabel: string; // "রেকর্ড" / "ভোটার"
  kind: "excel" | "pdf";
}) {
  if (uploads.length === 0) return null;
  const Icon = kind === "excel" ? FileSpreadsheet : FileText;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold">
          <Folder className="h-4 w-4 text-primary" /> সেভ করা ফাইল
        </h2>
        {selectedFile && (
          <button
            onClick={() => onSelect(null)}
            className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-3 py-1 text-xs font-medium hover:bg-accent"
          >
            <X className="h-3 w-3" /> ফিল্টার মুছুন
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        <button
          onClick={() => onSelect(null)}
          className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
            selectedFile === null
              ? "border-primary bg-primary/10 shadow-card"
              : "border-border bg-card hover:border-primary/60 hover:bg-accent/40"
          }`}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Folder className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">সব ফাইল</p>
            <p className="truncate text-xs text-muted-foreground">{totalLabel}</p>
          </div>
          {selectedFile === null && <Check className="h-4 w-4 text-primary" />}
        </button>

        {uploads.map((u) => {
          const active = selectedFile === u.fileName;
          return (
            <div
              key={u.id}
              className={`group relative flex items-center gap-3 rounded-xl border p-3 transition-all ${
                active
                  ? "border-primary bg-primary/10 shadow-card"
                  : "border-border bg-card hover:border-primary/60 hover:bg-accent/40"
              }`}
            >
              <button
                onClick={() => onSelect(active ? null : u.fileName)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    active ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{u.fileName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {u.count.toLocaleString("bn-BD")} টি {itemLabel}
                    {u.badge ? ` · ${u.badge}` : ""}
                  </p>
                  <p className="text-[10px] text-muted-foreground/80">
                    {formatBnDateTime(u.uploadedAt)}
                  </p>
                </div>
                {active && <Check className="h-4 w-4 text-primary" />}
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm(`"${u.fileName}" এর সব ডাটা মুছবেন?`)) onRemove(u.id);
                }}
                className="rounded p-1.5 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                aria-label="মুছুন"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
