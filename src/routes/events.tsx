import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Calendar, Plus, Trash2, Check, Clock } from "lucide-react";
import { eventsStore, type EventItem } from "@/lib/local-events";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { confirm } from "@/components/ConfirmDialog";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";

export const Route = createFileRoute("/events")({
  component: EventsPage,
  head: () => ({ meta: [
    { title: "ক্যালেন্ডার ও ইভেন্ট | উদ্যোক্তা নেটওয়ার্ক" },
    { name: "description", content: "মিটিং, ডেডলাইন ও ইভেন্ট ট্র্যাকিং" },
  ]}),
});

function EventsPage() {
  const [items, setItems] = useState<EventItem[]>([]);
  const [draft, setDraft] = useState<Partial<EventItem>>({ type: "meeting", date: new Date().toISOString().slice(0, 10) });

  const reload = () => setItems(eventsStore.list());
  useEffect(() => { reload(); }, []);

  const add = () => {
    if (!draft.title || !draft.date) return toast.error("শিরোনাম ও তারিখ দিন");
    eventsStore.add({ title: draft.title, date: draft.date, time: draft.time, type: (draft.type as any) || "meeting", notes: draft.notes });
    setDraft({ type: "meeting", date: new Date().toISOString().slice(0, 10) });
    toast.success("ইভেন্ট যোগ হয়েছে");
    reload();
  };

  const remove = async (id: string) => {
    if (!(await confirm({ title: "ইভেন্ট মুছবেন?", destructive: true, confirmText: "মুছুন" }))) return;
    eventsStore.remove(id); reload();
  };

  const toggleDone = (e: EventItem) => { eventsStore.update(e.id, { done: !e.done }); reload(); };

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = items.filter((e) => !e.done && e.date >= today);
  const past = items.filter((e) => e.done || e.date < today);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Calendar className="h-6 w-6" /></div>
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">ক্যালেন্ডার ও ইভেন্ট</h1>
          <p className="text-xs text-muted-foreground">মিটিং, ডেডলাইন ও গুরুত্বপূর্ণ তারিখ</p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Plus className="h-4 w-4" /> নতুন ইভেন্ট</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Label>শিরোনাম</Label><Input value={draft.title || ""} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="যেমন: ইউপি সভা" /></div>
          <div><Label>তারিখ</Label><Input type="date" value={draft.date || ""} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></div>
          <div><Label>সময়</Label><Input type="time" value={draft.time || ""} onChange={(e) => setDraft({ ...draft, time: e.target.value })} /></div>
          <div>
            <Label>ধরন</Label>
            <Select value={draft.type as string} onValueChange={(v) => setDraft({ ...draft, type: v as any })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="meeting">মিটিং</SelectItem>
                <SelectItem value="deadline">ডেডলাইন</SelectItem>
                <SelectItem value="holiday">ছুটি</SelectItem>
                <SelectItem value="other">অন্যান্য</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2"><Label>নোট</Label><Textarea rows={2} value={draft.notes || ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} /></div>
        </div>
        <Button className="mt-3" onClick={add}><Plus className="mr-1 h-4 w-4" /> যোগ করুন</Button>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-3 font-semibold">আগামী ইভেন্ট ({upcoming.length})</h2>
        {upcoming.length === 0 ? (
          <EmptyState icon={Calendar} title="কোনো ইভেন্ট নেই" description="উপরে নতুন ইভেন্ট যোগ করুন" />
        ) : (
          <ul className="divide-y divide-border">
            {upcoming.map((e) => <Row key={e.id} e={e} onDone={toggleDone} onRemove={remove} />)}
          </ul>
        )}
      </div>

      {past.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
          <h2 className="mb-3 font-semibold text-muted-foreground">পূর্বের / সম্পন্ন ({past.length})</h2>
          <ul className="divide-y divide-border opacity-70">
            {past.map((e) => <Row key={e.id} e={e} onDone={toggleDone} onRemove={remove} />)}
          </ul>
        </div>
      )}
    </div>
  );
}

const TYPE_LABEL: Record<EventItem["type"], string> = { meeting: "মিটিং", deadline: "ডেডলাইন", holiday: "ছুটি", other: "অন্যান্য" };

function Row({ e, onDone, onRemove }: { e: EventItem; onDone: (e: EventItem) => void; onRemove: (id: string) => void }) {
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className={`truncate font-medium ${e.done ? "line-through" : ""}`}>{e.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" /> {e.date}{e.time ? ` • ${e.time}` : ""}
          <span className="rounded bg-muted px-1.5 py-0.5">{TYPE_LABEL[e.type]}</span>
        </div>
        {e.notes && <div className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{e.notes}</div>}
      </div>
      <div className="flex shrink-0 gap-1">
        <button onClick={() => onDone(e)} className="rounded-lg p-1.5 hover:bg-muted" aria-label="done"><Check className="h-4 w-4" /></button>
        <button onClick={() => onRemove(e.id)} className="rounded-lg p-1.5 text-destructive hover:bg-destructive/10" aria-label="remove"><Trash2 className="h-4 w-4" /></button>
      </div>
    </li>
  );
}
