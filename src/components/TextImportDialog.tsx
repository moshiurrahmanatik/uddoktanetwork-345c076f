import { useState } from "react";
import { Sparkles, Loader2, FileText, X, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { addBirthRecordsManual } from "@/lib/birth-store";
import { addVoterRecordsManual } from "@/lib/voter-store";
import { addTaxRecordsManual } from "@/lib/tax-store";

type Kind = "birth" | "voter" | "tax";

export function TextImportDialog({
  kind,
  open,
  onClose,
  onDone,
}: {
  kind: Kind;
  open: boolean;
  onClose: () => void;
  onDone?: (count: number) => void;
}) {
  const [text, setText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [records, setRecords] = useState<any[] | null>(null);

  if (!open) return null;

  const titles: Record<Kind, string> = {
    birth: "টেক্সট থেকে জন্ম নিবন্ধন যোগ করুন",
    voter: "টেক্সট থেকে ভোটার যোগ করুন",
    tax: "টেক্সট থেকে কর/ট্যাক্স রেকর্ড যোগ করুন",
  };

  const placeholders: Record<Kind, string> = {
    birth: "যেকোনো ফরম্যাটে লিখুন:\n১. মোঃ রহিম, পিতা: করিম, মাতা: রহিমা, জন্ম: ০১/০১/২০১০, BRN: 20104810643105173, ঠিকানা: গ্রাম-ক, ওয়ার্ড-৩\n২. ...",
    voter: "নাম: রহিম\nভোটার নং: 1234567890\nপিতা: করিম\nজন্ম: 1990-01-01\nঠিকানা: ...\n\n(একাধিক ভোটার দিন)",
    tax: "হোল্ডিং ১০১ — মোঃ রহিম, পিতা: করিম, ওয়ার্ড ৩, মোট কর ৫০০, আদায় ৩০০\nহোল্ডিং ১০২ — ...",
  };

  const parse = async () => {
    if (text.trim().length < 5) {
      toast.error("টেক্সট দিন");
      return;
    }
    setParsing(true);
    try {
      const { data, error } = await supabase.functions.invoke("text-to-records", {
        body: { kind, text },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const list = (data?.records || []) as any[];
      if (list.length === 0) {
        toast.error("কোনো রেকর্ড পাওয়া যায়নি");
      } else {
        setRecords(list);
        toast.success(`${list.length} টি রেকর্ড পাওয়া গেছে — রিভিউ করুন`);
      }
    } catch (e: any) {
      toast.error(e.message || "AI ত্রুটি");
    } finally {
      setParsing(false);
    }
  };

  const save = async () => {
    if (!records?.length) return;
    setSaving(true);
    try {
      let count = 0;
      if (kind === "birth") count = (await addBirthRecordsManual(records)).added;
      else if (kind === "voter") count = (await addVoterRecordsManual(records)).added;
      else count = (await addTaxRecordsManual(records)).count;
      toast.success(`${count} টি রেকর্ড সংরক্ষণ হয়েছে`);
      onDone?.(count);
      reset();
      onClose();
    } catch (e: any) {
      toast.error(e.message || "সংরক্ষণ ব্যর্থ");
    } finally {
      setSaving(false);
    }
  };

  const reset = () => { setText(""); setRecords(null); };

  return (
    <div className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-black/50" onClick={onClose}>
      <div
        className="max-h-[calc(var(--visual-viewport-height)-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl bg-card p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Sparkles className="h-5 w-5 text-primary" /> {titles[kind]}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-muted"><X className="h-5 w-5" /></button>
        </div>

        {!records ? (
          <>
            <p className="mb-2 text-xs text-muted-foreground">
              যেকোনো ফরম্যাটে টেক্সট পেস্ট করুন — AI স্বয়ংক্রিয়ভাবে বিভাজন করে রেকর্ড বের করবে।
            </p>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={10}
              placeholder={placeholders[kind]}
              className="font-mono text-sm"
            />
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="outline" onClick={onClose}>বাতিল</Button>
              <Button onClick={parse} disabled={parsing || text.trim().length < 5}>
                {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {parsing ? "বিশ্লেষণ হচ্ছে..." : "AI দিয়ে বিশ্লেষণ"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-medium">
                <span className="text-success">{records.length}</span> টি রেকর্ড পাওয়া গেছে — সংরক্ষণের আগে রিভিউ করুন
              </p>
              <button onClick={() => setRecords(null)} className="text-xs text-muted-foreground hover:text-foreground">
                ← আবার পার্স করুন
              </button>
            </div>
            <div className="max-h-80 overflow-auto rounded-lg border border-border bg-muted/20">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted/80 backdrop-blur">
                  <tr>
                    {Object.keys(records[0] || {}).map((k) => (
                      <th key={k} className="p-1.5 text-left font-medium">{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {records.map((r, i) => (
                    <tr key={i} className="border-t border-border">
                      {Object.keys(records[0] || {}).map((k) => (
                        <td key={k} className="max-w-[200px] truncate p-1.5">{String(r[k] ?? "")}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="outline" onClick={reset} disabled={saving}>রিসেট</Button>
              <Button onClick={save} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {saving ? "সংরক্ষণ..." : `${records.length} টি যোগ করুন`}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
