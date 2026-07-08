import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { StickyNote, Plus, Trash2, Pin, PinOff, Save, X, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { confirm } from "@/components/ConfirmDialog";
import { notesStore, type NoteItem } from "@/lib/notes-store";
import { EmptyState } from "@/components/EmptyState";

import { formatBnDateTime } from "@/lib/utils";
export const Route = createFileRoute("/notes")({
  head: () => ({
    meta: [
      { title: "নোটপ্যাড | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "ব্যক্তিগত নোট ও মনে রাখার তথ্য সংরক্ষণ করুন।" },
    ],
  }),
  component: NotesPage,
});

const COLORS: { id: NoteItem["color"]; cls: string }[] = [
  { id: "default", cls: "bg-card" },
  { id: "yellow", cls: "bg-yellow-100 dark:bg-yellow-500/15" },
  { id: "green", cls: "bg-emerald-100 dark:bg-emerald-500/15" },
  { id: "blue", cls: "bg-blue-100 dark:bg-blue-500/15" },
  { id: "rose", cls: "bg-rose-100 dark:bg-rose-500/15" },
];
const colorCls = (c?: NoteItem["color"]) => COLORS.find((x) => x.id === (c ?? "default"))?.cls ?? COLORS[0].cls;

function NotesPage() {
  const [items, setItems] = useState<NoteItem[]>([]);
  const [editing, setEditing] = useState<NoteItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");

  const reload = () => setItems(notesStore.list());
  useEffect(() => { reload(); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((n) => (n.title + " " + n.body).toLowerCase().includes(q));
  }, [items, query]);

  const remove = async (id: string) => {
    if (!(await confirm({ title: "নোট মুছবেন?", destructive: true, confirmText: "মুছুন" }))) return;
    notesStore.remove(id); reload();
  };

  const togglePin = (n: NoteItem) => { notesStore.update(n.id, { pinned: !n.pinned }); reload(); };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <StickyNote className="h-6 w-6" />
        </div>
        <div className="flex-1">
          <h1 className="text-xl font-bold sm:text-2xl">নোটপ্যাড</h1>
          <p className="text-xs text-muted-foreground">গুরুত্বপূর্ণ তথ্য সংরক্ষণ করে রাখুন</p>
        </div>
        <Button onClick={() => { setCreating(true); setEditing(null); }} className="gap-1">
          <Plus className="h-4 w-4" /> নতুন নোট
        </Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="নোট খুঁজুন..." className="pl-9" />
      </div>

      {creating && (
        <NoteEditor
          onSave={(data) => { notesStore.add(data); setCreating(false); reload(); toast.success("নোট যোগ হয়েছে"); }}
          onCancel={() => setCreating(false)}
        />
      )}

      {editing && (
        <NoteEditor
          initial={editing}
          onSave={(data) => { notesStore.update(editing.id, data); setEditing(null); reload(); toast.success("আপডেট হয়েছে"); }}
          onCancel={() => setEditing(null)}
        />
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={StickyNote} title="কোনো নোট নেই" description="উপরে 'নতুন নোট' বাটন থেকে শুরু করুন" />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((n) => (
            <div key={n.id} className={`rounded-2xl border border-border p-4 shadow-card transition hover:shadow-glow ${colorCls(n.color)}`}>
              <div className="flex items-start justify-between gap-2">
                <button onClick={() => { setEditing(n); setCreating(false); }} className="min-w-0 flex-1 text-left">
                  <div className="truncate font-semibold">{n.title || "(শিরোনামহীন)"}</div>
                  <div className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground line-clamp-6">{n.body}</div>
                </button>
                <div className="flex shrink-0 flex-col gap-1">
                  <button onClick={() => togglePin(n)} className="rounded p-1 hover:bg-muted" title={n.pinned ? "আনপিন" : "পিন"}>
                    {n.pinned ? <Pin className="h-4 w-4 text-primary" /> : <PinOff className="h-4 w-4 text-muted-foreground" />}
                  </button>
                  <button onClick={() => remove(n.id)} className="rounded p-1 text-destructive hover:bg-destructive/10">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="mt-2 text-[10px] text-muted-foreground">
                {formatBnDateTime(n.updated_at)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NoteEditor({ initial, onSave, onCancel }: {
  initial?: NoteItem;
  onSave: (data: { title: string; body: string; color?: NoteItem["color"]; pinned?: boolean }) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [color, setColor] = useState<NoteItem["color"]>(initial?.color ?? "default");
  const [pinned, setPinned] = useState(initial?.pinned ?? false);

  const submit = () => {
    if (!title.trim() && !body.trim()) return toast.error("শিরোনাম বা নোট লিখুন");
    onSave({ title: title.trim(), body: body.trim(), color, pinned });
  };

  return (
    <div className={`rounded-2xl border border-border p-4 shadow-card ${colorCls(color)}`}>
      <div className="space-y-3">
        <div>
          <Label>শিরোনাম</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="যেমন: কালকের কাজ" autoFocus />
        </div>
        <div>
          <Label>নোট</Label>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} placeholder="বিস্তারিত লিখুন..." />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">রঙ:</span>
            {COLORS.map((c) => (
              <button
                key={c.id}
                onClick={() => setColor(c.id)}
                className={`h-6 w-6 rounded-full border-2 ${c.cls} ${color === c.id ? "border-primary ring-2 ring-primary/30" : "border-border"}`}
                aria-label={c.id}
              />
            ))}
          </div>
          <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-4 w-4" />
            পিন করুন
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel} className="gap-1"><X className="h-4 w-4" /> বাতিল</Button>
          <Button onClick={submit} className="gap-1"><Save className="h-4 w-4" /> সংরক্ষণ</Button>
        </div>
      </div>
    </div>
  );
}
