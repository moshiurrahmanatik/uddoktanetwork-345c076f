import { useState } from "react";
import { Columns3, Check, X, FileDown, FileSpreadsheet } from "lucide-react";

export type PickerColumn = { key: string; label: string };
export type ExportFormat = "pdf" | "excel";

type Props = {
  title: string;
  columns: PickerColumn[];
  defaultSelected?: string[]; // keys
  formats?: ExportFormat[];   // which buttons to show
  onClose: () => void;
  onConfirm: (selectedKeys: string[], format: ExportFormat) => void;
};

export function ColumnPickerModal({
  title, columns, defaultSelected, formats = ["pdf", "excel"], onClose, onConfirm,
}: Props) {
  const [sel, setSel] = useState<Set<string>>(
    new Set(defaultSelected ?? columns.map((c) => c.key)),
  );
  const toggle = (k: string) => {
    setSel((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });
  };
  const allOn = sel.size === columns.length;
  const toggleAll = () => setSel(allOn ? new Set() : new Set(columns.map((c) => c.key)));

  const confirm = (fmt: ExportFormat) => {
    if (sel.size === 0) return;
    const ordered = columns.filter((c) => sel.has(c.key)).map((c) => c.key);
    onConfirm(ordered, fmt);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-hidden rounded-t-2xl bg-card shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border p-4">
          <div className="flex items-center gap-2">
            <Columns3 className="h-5 w-5 text-primary" />
            <div>
              <div className="text-sm font-bold">{title}</div>
              <div className="text-[11px] text-muted-foreground">এক্সপোর্টের আগে কলাম সিলেক্ট করুন</div>
            </div>
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>

        <div className="border-b border-border px-4 py-2">
          <button onClick={toggleAll} className="text-xs font-semibold text-primary hover:underline">
            {allOn ? "সব আনচেক করুন" : "সব চেক করুন"} ({sel.size}/{columns.length})
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {columns.map((c) => {
              const on = sel.has(c.key);
              return (
                <button key={c.key} type="button" onClick={() => toggle(c.key)}
                  className={`flex items-center gap-2 rounded-lg border p-2.5 text-left text-sm transition-colors ${on ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                    {on && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="flex-1">{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border p-3">
          <button onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm">বাতিল</button>
          {formats.includes("pdf") && (
            <button onClick={() => confirm("pdf")} disabled={sel.size === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-destructive/90 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
              <FileDown className="h-4 w-4" /> PDF
            </button>
          )}
          {formats.includes("excel") && (
            <button onClick={() => confirm("excel")} disabled={sel.size === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-success px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
