// Ward-wise tax report preview dialog with year-range selector
// and template/register column toggle. Exports Excel or PDF after preview.
import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { FileSpreadsheet, FileDown } from "lucide-react";
import type { TaxRecord } from "@/lib/tax-store";
import {
  exportTaxExcel, exportTaxPdf, renderTaxSectionHtml,
  groupByWard, currentFyStart, TAX_PRINT_CSS, toBn,
  type TaxExportOptions,
} from "@/lib/tax-export";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  records: TaxRecord[];
  scopeLabel?: string;
};

export function TaxExportPreview({ open, onOpenChange, records, scopeLabel }: Props) {
  const [yearCount, setYearCount] = useState<number>(5);
  const [yearStart, setYearStart] = useState<number>(currentFyStart());
  const [onlyPaid, setOnlyPaid] = useState<boolean>(false);
  const [useTemplate, setUseTemplate] = useState<boolean>(false);
  const [activeWard, setActiveWard] = useState<string>("");

  const filtered = useMemo(
    () => (onlyPaid ? records.filter((r) => (Number(r.paid_amount) || 0) > 0) : records),
    [records, onlyPaid],
  );
  const groups = useMemo(() => groupByWard(filtered), [filtered]);

  // Default selected tab to first ward
  if (open && groups.length > 0 && !groups.find((g) => g.ward === activeWard)) {
    queueMicrotask(() => setActiveWard(groups[0].ward));
  }

  const opts: TaxExportOptions = {
    yearCount, yearStart, onlyPaid, useTemplate,
    scopeLabel,
  };

  const previewHtml = useMemo(() => {
    if (!open) return "";
    const target = groups.find((g) => g.ward === activeWard) ?? groups[0];
    if (!target) {
      return `<div style="padding:24px;text-align:center;color:#666">কোনো রেকর্ড নেই</div>`;
    }
    const html = renderTaxSectionHtml(target.ward, target.items, opts, 0);
    return `<style>${TAX_PRINT_CSS}body{font-family:inherit;color:inherit;margin:0;padding:8px}</style>${html}`;
  }, [open, groups, activeWard, opts]);

  const fyOptions = useMemo(() => {
    const cur = currentFyStart();
    return Array.from({ length: 11 }, (_, i) => cur - 5 + i);
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl">
        <DialogHeader>
          <DialogTitle>📊 বার্ষিক প্রতিবেদন প্রিভিউ {scopeLabel ? `— ${scopeLabel}` : ""}</DialogTitle>
        </DialogHeader>

        {/* Controls */}
        <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3 md:grid-cols-4">
          <div>
            <Label className="text-xs">বছরের সংখ্যা</Label>
            <Select value={String(yearCount)} onValueChange={(v) => setYearCount(Number(v))}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[3, 5, 7, 10].map((n) => (
                  <SelectItem key={n} value={String(n)}>{toBn(n)} বছর</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">কাস্টম সংখ্যা (১–২০)</Label>
            <Input
              type="number" min={1} max={20}
              value={yearCount}
              onChange={(e) => setYearCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
              className="h-9"
            />
          </div>
          <div>
            <Label className="text-xs">শুরুর অর্থবছর</Label>
            <Select value={String(yearStart)} onValueChange={(v) => setYearStart(Number(v))}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                {fyOptions.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {toBn(y)}-{toBn(y + 1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={onlyPaid} onChange={(e) => setOnlyPaid(e.target.checked)} />
              শুধু আদায়কৃত
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={useTemplate} onChange={(e) => setUseTemplate(e.target.checked)} />
              আপলোড টেমপ্লেট কলাম ব্যবহার
            </label>
          </div>
        </div>

        {/* Ward tabs + preview */}
        {groups.length === 0 ? (
          <div className="rounded border p-8 text-center text-sm text-muted-foreground">
            কোনো রেকর্ড নেই — ফিল্টার পরিবর্তন করুন।
          </div>
        ) : (
          <Tabs value={activeWard || groups[0].ward} onValueChange={setActiveWard}>
            <TabsList className="flex h-auto flex-wrap justify-start gap-1">
              {groups.map((g) => (
                <TabsTrigger key={g.ward} value={g.ward} className="text-xs">
                  ওয়ার্ড {toBn(g.ward)} ({toBn(g.items.length)})
                </TabsTrigger>
              ))}
            </TabsList>
            {groups.map((g) => (
              <TabsContent key={g.ward} value={g.ward} className="mt-2">
                <div
                  className="max-h-[55vh] overflow-auto rounded border bg-white p-2 text-black"
                  // eslint-disable-next-line react/no-danger
                  dangerouslySetInnerHTML={{
                    __html: g.ward === (activeWard || groups[0].ward) ? previewHtml : "",
                  }}
                />
              </TabsContent>
            ))}
          </Tabs>
        )}

        {/* Actions */}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>বন্ধ</Button>
          <Button
            variant="outline"
            className="gap-1 border-emerald-300"
            onClick={() => exportTaxExcel(records, opts)}
            disabled={groups.length === 0}
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" /> Excel ডাউনলোড
          </Button>
          <Button
            className="gap-1"
            onClick={() => exportTaxPdf(records, opts)}
            disabled={groups.length === 0}
          >
            <FileDown className="h-4 w-4" /> PDF এক্সপোর্ট
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
