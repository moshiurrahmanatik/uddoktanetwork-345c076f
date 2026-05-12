import { useEffect, useState } from "react";
import { Loader2, Plus, Save, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { getSetting, setSetting } from "@/lib/app-settings";
import { clearTutorialsCache, type TutorialVideo } from "@/components/TutorialVideos";

function uid() { return Math.random().toString(36).slice(2, 10); }

export function TutorialsAdmin() {
  const [list, setList] = useState<TutorialVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const v = await getSetting<TutorialVideo[]>("tutorial_videos");
      setList(Array.isArray(v) ? v : []);
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      // basic cleanup: drop entries without title
      const cleaned = list.filter((v) => v.title.trim());
      await setSetting("tutorial_videos", cleaned);
      clearTutorialsCache();
      toast.success("টিউটোরিয়াল সংরক্ষিত");
    } catch (e: any) {
      toast.error(e.message || "সংরক্ষণ ব্যর্থ");
    } finally { setSaving(false); }
  };

  const add = () => setList((l) => [...l, { id: uid(), title: "", youtube_id: "", description: "", duration: "", category: "" }]);
  const update = (id: string, patch: Partial<TutorialVideo>) =>
    setList((l) => l.map((v) => v.id === id ? { ...v, ...patch } : v));
  const remove = (id: string) => setList((l) => l.filter((v) => v.id !== id));

  if (loading) return <div className="p-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Video className="h-5 w-5" /></div>
        <div className="flex-1">
          <h3 className="text-base font-bold">ভিডিও টিউটোরিয়াল</h3>
          <p className="text-xs text-muted-foreground">সহায়তা পেজে ব্যবহারকারীদের দেখানো ভিডিও তালিকা পরিচালনা করুন। YouTube ভিডিও ID দিন (URL এর `v=` এর পরে অংশ)।</p>
        </div>
      </div>

      <div className="space-y-3">
        {list.length === 0 && (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            এখনো কোনো টিউটোরিয়াল নেই — নিচের বাটনে ক্লিক করে যোগ করুন।
          </div>
        )}
        {list.map((v) => (
          <div key={v.id} className="rounded-xl border border-border bg-card p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <input value={v.title} onChange={(e) => update(v.id, { title: e.target.value })} placeholder="ভিডিওর শিরোনাম *" className="h-9 rounded border border-border bg-background px-2 text-sm outline-none focus:border-primary" />
              <input value={v.category || ""} onChange={(e) => update(v.id, { category: e.target.value })} placeholder="ক্যাটাগরি (যেমন: জন্ম নিবন্ধন)" className="h-9 rounded border border-border bg-background px-2 text-sm outline-none focus:border-primary" />
              <input value={v.youtube_id || ""} onChange={(e) => update(v.id, { youtube_id: e.target.value.trim() })} placeholder="YouTube ID (যেমন: dQw4w9WgXcQ)" className="h-9 rounded border border-border bg-background px-2 font-mono text-xs outline-none focus:border-primary" />
              <input value={v.duration || ""} onChange={(e) => update(v.id, { duration: e.target.value })} placeholder="দৈর্ঘ্য (যেমন: 5:23)" className="h-9 rounded border border-border bg-background px-2 text-sm outline-none focus:border-primary" />
              <textarea value={v.description || ""} onChange={(e) => update(v.id, { description: e.target.value })} placeholder="সংক্ষিপ্ত বিবরণ" rows={2} className="rounded border border-border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary sm:col-span-2" />
            </div>
            <div className="mt-2 flex justify-end">
              <button onClick={() => remove(v.id)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-destructive hover:bg-destructive/10">
                <Trash2 className="h-3.5 w-3.5" /> মুছুন
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap justify-between gap-2">
        <button onClick={add} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs hover:bg-muted">
          <Plus className="h-3.5 w-3.5" /> নতুন ভিডিও
        </button>
        <button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} সংরক্ষণ
        </button>
      </div>
    </div>
  );
}
