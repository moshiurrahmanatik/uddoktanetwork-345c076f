import { useEffect, useState } from "react";
import { CalendarOff, Plus, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getSetting, setSetting } from "@/lib/app-settings";

type HolidaysValue = { dates: string[] };

function toBnDate(d: string) {
  try {
    return new Date(d + "T00:00:00").toLocaleDateString("bn-BD", {
      weekday: "long", year: "numeric", month: "long", day: "numeric",
    });
  } catch { return d; }
}

export function HolidaySettings() {
  const [dates, setDates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newDate, setNewDate] = useState("");

  useEffect(() => {
    (async () => {
      const v = await getSetting<HolidaysValue>("charge_holidays");
      setDates(Array.isArray(v?.dates) ? v!.dates : []);
      setLoading(false);
    })();
  }, []);

  const save = async (next: string[]) => {
    setSaving(true);
    try {
      await setSetting("charge_holidays", { dates: next });
      setDates(next);
      toast.success("সংরক্ষিত হয়েছে");
    } catch (e: any) {
      toast.error(e.message || "সংরক্ষণ ব্যর্থ");
    } finally {
      setSaving(false);
    }
  };

  const addDate = async () => {
    if (!newDate) return;
    if (dates.includes(newDate)) {
      toast.info("এই তারিখটি ইতিমধ্যে যোগ করা আছে");
      return;
    }
    const next = [...dates, newDate].sort();
    setNewDate("");
    await save(next);
  };

  const removeDate = async (d: string) => {
    await save(dates.filter((x) => x !== d));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <CalendarOff className="h-5 w-5 text-amber-300" />
        <div>
          <h3 className="text-base font-bold text-foreground">ছুটির দিন (চার্জ বন্ধ)</h3>
          <p className="text-xs text-muted-foreground">
            শুক্রবার সব সময় বন্ধ। নিচে অতিরিক্ত তারিখ যোগ করলে সেই দিনগুলোতে দৈনিক ২ টাকা কাটা হবে না।
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-muted/30 p-3">
        <div className="flex-1 min-w-[200px]">
          <label className="mb-1 block text-xs text-muted-foreground">নতুন ছুটির তারিখ</label>
          <input
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-amber-500"
          />
        </div>
        <button
          onClick={addDate}
          disabled={!newDate || saving}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-amber-500 px-4 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> যোগ করুন
        </button>
      </div>

      <div className="rounded-xl border border-border bg-muted/30">
        {loading ? (
          <div className="p-6 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-amber-400" /></div>
        ) : dates.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">কোনো অতিরিক্ত ছুটির দিন যোগ করা হয়নি।</div>
        ) : (
          <ul className="divide-y divide-border">
            {dates.map((d) => (
              <li key={d} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div>
                  <div className="text-sm font-semibold text-foreground">{d}</div>
                  <div className="text-xs text-muted-foreground">{toBnDate(d)}</div>
                </div>
                <button
                  onClick={() => removeDate(d)}
                  disabled={saving}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-red-500/15 text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                  title="মুছুন"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
