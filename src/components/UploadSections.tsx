import { FileSpreadsheet, FileText, Folder, X, Check } from "lucide-react";

export type UploadCard = {
  id: string;
  fileName: string;
  uploadedAt: number;
  count: number;
  badge?: string;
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
  itemLabel: string;
  kind: "excel" | "pdf";
}) {
  if (uploads.length === 0) return null;
  const Icon = kind === "excel" ? FileSpreadsheet : FileText;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-white/60">
          <Folder className="h-3.5 w-3.5 text-emerald-400" /> সেভ করা ফাইল
        </h2>
        {selectedFile && (
          <button
            onClick={() => onSelect(null)}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-white/80 transition hover:bg-white/10"
          >
            <X className="h-3 w-3" /> ফিল্টার মুছুন
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        <button
          onClick={() => onSelect(null)}
          className={`flex items-center gap-3 rounded-xl border p-3 text-left backdrop-blur-xl transition-all ${
            selectedFile === null
              ? "border-emerald-400/40 bg-emerald-400/10 shadow-lg shadow-emerald-500/10"
              : "border-white/10 bg-white/[0.04] hover:border-white/20 hover:bg-white/[0.07]"
          }`}
        >
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
            selectedFile === null
              ? "bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow"
              : "bg-white/10 text-white/80"
          }`}>
            <Folder className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">সব ফাইল</p>
            <p className="truncate text-xs text-white/50">{totalLabel}</p>
          </div>
          {selectedFile === null && <Check className="h-4 w-4 text-emerald-400" />}
        </button>

        {uploads.map((u) => {
          const active = selectedFile === u.fileName;
          return (
            <div
              key={u.id}
              className={`group relative flex items-center gap-3 rounded-xl border p-3 backdrop-blur-xl transition-all ${
                active
                  ? "border-emerald-400/40 bg-emerald-400/10 shadow-lg shadow-emerald-500/10"
                  : "border-white/10 bg-white/[0.04] hover:border-white/20 hover:bg-white/[0.07]"
              }`}
            >
              <button
                onClick={() => onSelect(active ? null : u.fileName)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    active
                      ? "bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow"
                      : "bg-white/10 text-white/80"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{u.fileName}</p>
                  <p className="truncate text-xs text-white/55">
                    {u.count.toLocaleString("bn-BD")} টি {itemLabel}
                    {u.badge ? ` · ${u.badge}` : ""}
                  </p>
                  <p className="text-[10px] text-white/35">
                    {new Date(u.uploadedAt).toLocaleString("bn-BD")}
                  </p>
                </div>
                {active && <Check className="h-4 w-4 text-emerald-400" />}
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm(`"${u.fileName}" এর সব ডাটা মুছবেন?`)) onRemove(u.id);
                }}
                className="rounded p-1.5 text-white/40 opacity-0 transition hover:bg-rose-500/20 hover:text-rose-300 group-hover:opacity-100"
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
