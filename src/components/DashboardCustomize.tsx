import { useEffect, useRef, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, RotateCcw } from "lucide-react";

export type WidgetId =
  | "kpis"
  | "appsKpi"
  | "progress"
  | "ledgerTrend"
  | "taxPie"
  | "genderPie"
  | "birthGender"
  | "appStatus"
  | "appTypes"
  | "voterByWard"
  | "birthByWard"
  | "ledger";

export type WidgetConfig = { id: WidgetId; visible: boolean };

export const WIDGET_LABELS: Record<WidgetId, string> = {
  kpis: "মূল KPI কার্ড",
  appsKpi: "আবেদন সারাংশ KPI",
  progress: "ট্যাক্স সংগ্রহ অগ্রগতি",
  ledgerTrend: "নিট মুনাফা প্রবণতা",
  taxPie: "ট্যাক্স বিন্যাস (পাই)",
  genderPie: "ভোটার লিঙ্গ অনুপাত",
  birthGender: "জন্ম নিবন্ধন লিঙ্গ অনুপাত",
  appStatus: "আবেদনের অবস্থা",
  appTypes: "শীর্ষ আবেদন ধরন",
  voterByWard: "ওয়ার্ড অনুযায়ী ভোটার",
  birthByWard: "ওয়ার্ড অনুযায়ী জন্ম নিবন্ধন",
  ledger: "১৪ দিনের আয় ও খরচ",
};

export const DEFAULT_CONFIG: WidgetConfig[] = [
  { id: "kpis", visible: true },
  { id: "appsKpi", visible: true },
  { id: "progress", visible: true },
  { id: "ledgerTrend", visible: true },
  { id: "taxPie", visible: true },
  { id: "genderPie", visible: true },
  { id: "birthGender", visible: true },
  { id: "appStatus", visible: true },
  { id: "appTypes", visible: true },
  { id: "voterByWard", visible: true },
  { id: "birthByWard", visible: true },
  { id: "ledger", visible: true },
];

const STORAGE_KEY = "dashboard.widgets.v1";

export function loadConfig(): WidgetConfig[] {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as WidgetConfig[];
    // Merge with defaults so newly added widgets show up
    const seen = new Set(parsed.map((w) => w.id));
    const merged = [...parsed.filter((w) => WIDGET_LABELS[w.id])];
    for (const def of DEFAULT_CONFIG) {
      if (!seen.has(def.id)) merged.push(def);
    }
    return merged;
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function useDashboardConfig() {
  const [config, setConfig] = useState<WidgetConfig[]>(DEFAULT_CONFIG);
  useEffect(() => { setConfig(loadConfig()); }, []);
  const save = (next: WidgetConfig[]) => {
    setConfig(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
  };
  return { config, save };
}

export function DashboardCustomize({
  open, onOpenChange, config, onChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  config: WidgetConfig[];
  onChange: (next: WidgetConfig[]) => void;
}) {
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= config.length) return;
    const next = [...config];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const reorder = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= config.length || to >= config.length) return;
    const next = [...config];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };
  const toggle = (i: number) => {
    const next = config.map((w, k) => (k === i ? { ...w, visible: !w.visible } : w));
    onChange(next);
  };
  const reset = () => onChange(DEFAULT_CONFIG);

  const dragIndex = useRef<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>ড্যাশবোর্ড কাস্টমাইজ করুন</SheetTitle>
          <SheetDescription>
            উইজেট টেনে সাজান, লুকান বা দেখান। পরিবর্তন স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে।
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 flex justify-end">
          <button
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium hover:bg-muted"
          >
            <RotateCcw className="h-3 w-3" /> ডিফল্ট
          </button>
        </div>

        <ul className="mt-3 divide-y rounded-xl border">
          {config.map((w, i) => (
            <li
              key={w.id}
              draggable
              onDragStart={(e) => {
                dragIndex.current = i;
                e.dataTransfer.effectAllowed = "move";
                try { e.dataTransfer.setData("text/plain", String(i)); } catch {}
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (overIndex !== i) setOverIndex(i);
              }}
              onDragLeave={() => { if (overIndex === i) setOverIndex(null); }}
              onDrop={(e) => {
                e.preventDefault();
                const from = dragIndex.current ?? Number(e.dataTransfer.getData("text/plain"));
                reorder(from, i);
                dragIndex.current = null;
                setOverIndex(null);
              }}
              onDragEnd={() => { dragIndex.current = null; setOverIndex(null); }}
              className={`flex items-center gap-2 p-3 transition-colors ${
                overIndex === i ? "bg-primary/10" : ""
              }`}
            >
              <span className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing" aria-label="টেনে সাজান">
                <GripVertical className="h-4 w-4" />
              </span>
              <div className="flex flex-col gap-1 sm:hidden">
                <button
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  className="rounded p-1 hover:bg-muted disabled:opacity-30"
                  aria-label="উপরে নিন"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  disabled={i === config.length - 1}
                  onClick={() => move(i, 1)}
                  className="rounded p-1 hover:bg-muted disabled:opacity-30"
                  aria-label="নিচে নিন"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex-1 text-sm font-medium">{WIDGET_LABELS[w.id]}</div>
              <button
                onClick={() => toggle(i)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  w.visible ? "border-success/40 bg-success/10 text-success" : "text-muted-foreground"
                }`}
              >
                {w.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {w.visible ? "দৃশ্যমান" : "লুকানো"}
              </button>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
