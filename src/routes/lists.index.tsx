import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Plus, ClipboardList, Pencil, Trash2, Users, Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountGuard } from "@/components/AccountGuard";
import { toast } from "sonner";
import { confirm } from "@/components/ConfirmDialog";

export const Route = createFileRoute("/lists/")({
  head: () => ({
    meta: [
      { title: "কাস্টম তালিকা — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "অটোরিকশা চালক, খেলোয়াড় প্রভৃতি কাস্টম তালিকা তৈরি করুন NID/জন্ম নিবন্ধন স্ক্যান করে।" },
    ],
  }),
  component: () => <AccountGuard allow="udyokta"><ListsPage /></AccountGuard>,
});

type CustomList = {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  extra_fields: { key: string; label: string }[];
  created_at: string;
  member_count?: number;
};

const CATEGORY_SUGGESTIONS = [
  "অটোরিকশা চালক", "খেলোয়াড়", "শ্রমিক", "কৃষক", "মৎস্যজীবী",
  "ছাত্র/ছাত্রী", "প্রতিবন্ধী", "মুক্তিযোদ্ধা", "নারী উদ্যোক্তা", "অন্যান্য",
];

function ListsPage() {
  const { user } = useAuth();
  const [lists, setLists] = useState<CustomList[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CustomList | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("custom_lists")
      .select("id,name,category,description,extra_fields,created_at")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    const ls = ((data as any[]) || []).map((l) => ({
      ...l,
      extra_fields: Array.isArray(l.extra_fields) ? l.extra_fields : [],
    })) as CustomList[];
    // Fetch counts
    const counts: Record<string, number> = {};
    if (ls.length) {
      const { data: cs } = await supabase
        .from("custom_list_members")
        .select("list_id")
        .in("list_id", ls.map((l) => l.id));
      ((cs as any[]) || []).forEach((r) => {
        counts[r.list_id] = (counts[r.list_id] || 0) + 1;
      });
    }
    setLists(ls.map((l) => ({ ...l, member_count: counts[l.id] || 0 })));
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const remove = async (id: string) => {
    if (!(await confirm({ title: "তালিকাটি মুছে ফেলবেন?", description: "সব সদস্যসহ মুছে যাবে।", destructive: true, confirmText: "মুছুন" }))) return;
    const { error } = await supabase.from("custom_lists").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মোছা হয়েছে");
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <Link to="/" className="mb-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> হোম
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold sm:text-2xl">কাস্টম তালিকা</h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              যেমন: অটোরিকশা চালক, খেলোয়াড় — NID/জন্ম নিবন্ধন স্ক্যান করে সদস্য যোগ করুন।
            </p>
          </div>
          <button
            onClick={() => { setEditing(null); setShowForm(true); }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> নতুন তালিকা
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : lists.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-10 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">এখনো কোনো তালিকা তৈরি করা হয়নি।</p>
          <button
            onClick={() => { setEditing(null); setShowForm(true); }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> প্রথম তালিকা তৈরি করুন
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((l) => (
            <div key={l.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <Link to="/lists/$listId" params={{ listId: l.id }} className="flex-1">
                  <h3 className="font-bold leading-tight">{l.name}</h3>
                  {l.category && <div className="mt-0.5 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{l.category}</div>}
                </Link>
                <div className="flex gap-1">
                  <button onClick={() => { setEditing(l); setShowForm(true); }} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" title="সম্পাদনা">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => remove(l.id)} className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" title="মুছুন">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {l.description && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{l.description}</p>}
              <Link to="/lists/$listId" params={{ listId: l.id }} className="mt-3 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Users className="h-3.5 w-3.5" /> {(l.member_count ?? 0).toLocaleString("bn-BD")} জন
                </span>
                <span className="font-medium text-primary">খুলুন →</span>
              </Link>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <ListForm
          editing={editing}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSaved={() => { setShowForm(false); setEditing(null); load(); }}
        />
      )}
    </div>
  );
}

function ListForm({ editing, onClose, onSaved }: { editing: CustomList | null; onClose: () => void; onSaved: () => void }) {
  const { user } = useAuth();
  const [name, setName] = useState(editing?.name ?? "");
  const [category, setCategory] = useState(editing?.category ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [extraFields, setExtraFields] = useState<{ key: string; label: string }[]>(editing?.extra_fields ?? []);
  const [saving, setSaving] = useState(false);

  const addField = () => setExtraFields((f) => [...f, { key: `field_${f.length + 1}`, label: "" }]);
  const updateField = (i: number, label: string) => setExtraFields((f) => f.map((x, idx) => idx === i ? { ...x, label, key: label.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_\u0980-\u09ff]/g, "") || `field_${idx + 1}` } : x));
  const removeField = (i: number) => setExtraFields((f) => f.filter((_, idx) => idx !== i));

  const save = async () => {
    if (!user) return;
    if (!name.trim()) return toast.error("তালিকার নাম দিন");
    setSaving(true);
    const payload = {
      user_id: user.id,
      name: name.trim(),
      category: category.trim() || null,
      description: description.trim() || null,
      extra_fields: extraFields.filter((f) => f.label.trim()),
    };
    const { error } = editing
      ? await supabase.from("custom_lists").update(payload).eq("id", editing.id)
      : await supabase.from("custom_lists").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(editing ? "আপডেট হয়েছে" : "তালিকা তৈরি হয়েছে");
    onSaved();
  };

  return (
    <div className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-black/50" onClick={onClose}>
      <div className="max-h-[calc(var(--visual-viewport-height)-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{editing ? "তালিকা সম্পাদনা" : "নতুন তালিকা"}</h2>
          <button onClick={onClose} className="rounded p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium">তালিকার নাম *</label>
            <input
              value={name} onChange={(e) => setName(e.target.value)} required
              placeholder="যেমন: অটোরিকশা চালক ২০২৬"
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">ক্যাটাগরি</label>
            <input
              value={category} onChange={(e) => setCategory(e.target.value)}
              list="cat-list"
              placeholder="ক্যাটাগরি বাছুন বা লিখুন"
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
            <datalist id="cat-list">
              {CATEGORY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">বিবরণ (ঐচ্ছিক)</label>
            <textarea
              value={description} onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-medium">অতিরিক্ত ফিল্ড (যেমন: গাড়ি নং, জার্সি নং)</label>
              <button onClick={addField} type="button" className="inline-flex items-center gap-1 rounded text-xs font-medium text-primary hover:underline">
                <Plus className="h-3 w-3" /> যোগ করুন
              </button>
            </div>
            {extraFields.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">কোনো অতিরিক্ত ফিল্ড নেই। প্রয়োজন হলে যোগ করুন।</p>
            ) : (
              <div className="space-y-2">
                {extraFields.map((f, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      value={f.label} onChange={(e) => updateField(i, e.target.value)}
                      placeholder="ফিল্ডের নাম"
                      className="h-8 flex-1 rounded border border-border bg-background px-2 text-xs"
                    />
                    <button onClick={() => removeField(i)} type="button" className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <button onClick={onClose} type="button" className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50">বাতিল</button>
            <button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              সংরক্ষণ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
