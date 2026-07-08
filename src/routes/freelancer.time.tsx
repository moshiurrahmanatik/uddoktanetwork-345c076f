import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Clock, Play, Square, Trash2, Plus } from "lucide-react";
import { AccountGuard } from "@/components/AccountGuard";
import { freelancerStore, useFreelancerData } from "@/lib/freelancer-store";

import { formatBnDateTime } from "@/lib/utils";
export const Route = createFileRoute("/freelancer/time")({
  head: () => ({ meta: [{ title: "টাইম ট্র্যাকিং — ফ্রিল্যান্সার" }] }),
  component: () => (
    <AccountGuard allow="freelancer">
      <TimePage />
    </AccountGuard>
  ),
});

function TimePage() {
  const { time, projects } = useFreelancerData();
  const [task, setTask] = useState("");
  const [projectId, setProjectId] = useState("");
  const [billable, setBillable] = useState(true);
  const [running, setRunning] = useState<{ task: string; project_id: string; billable: boolean; started_at: number } | null>(() => {
    try { return JSON.parse(localStorage.getItem("udc.freelancer.running") || "null"); } catch { return null; }
  });
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (running) localStorage.setItem("udc.freelancer.running", JSON.stringify(running));
    else localStorage.removeItem("udc.freelancer.running");
  }, [running]);

  const start = () => {
    if (!task.trim()) return;
    setRunning({ task: task.trim(), project_id: projectId, billable, started_at: Date.now() });
  };
  const stop = () => {
    if (!running) return;
    const minutes = Math.max(1, Math.round((Date.now() - running.started_at) / 60000));
    freelancerStore.addTime({
      task: running.task,
      project_id: running.project_id || undefined,
      started_at: new Date(running.started_at).toISOString(),
      ended_at: new Date().toISOString(),
      minutes, billable: running.billable,
    });
    setRunning(null); setTask("");
  };

  const addManual = () => {
    const mins = Number(prompt("কত মিনিট কাজ করেছেন?") || "0");
    if (!mins || !task.trim()) return;
    freelancerStore.addTime({
      task: task.trim(), project_id: projectId || undefined,
      started_at: new Date().toISOString(),
      minutes: mins, billable,
    });
    setTask("");
  };

  const elapsed = running ? Math.floor((now - running.started_at) / 1000) : 0;
  const hh = String(Math.floor(elapsed / 3600)).padStart(2, "0");
  const mm = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  const totalToday = time
    .filter((t) => new Date(t.created_at).toDateString() === new Date().toDateString())
    .reduce((s, t) => s + t.minutes, 0);
  const totalWeek = time
    .filter((t) => Date.now() - new Date(t.created_at).getTime() < 7 * 24 * 3600 * 1000)
    .reduce((s, t) => s + t.minutes, 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="icon-tile h-10 w-10"><Clock className="h-5 w-5" /></div>
        <div>
          <h1 className="text-xl font-bold">টাইম ট্র্যাকিং</h1>
          <p className="text-xs text-muted-foreground">আজ: {Math.floor(totalToday/60)}h {totalToday%60}m · সপ্তাহ: {Math.floor(totalWeek/60)}h {totalWeek%60}m</p>
        </div>
      </div>

      <div className="card-premium p-5">
        {running ? (
          <div className="space-y-3 text-center">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">চলছে…</div>
            <div className="font-mono text-4xl font-bold text-primary">{hh}:{mm}:{ss}</div>
            <div className="text-sm">{running.task}</div>
            <button onClick={stop} className="btn-shine inline-flex items-center gap-2 rounded-xl bg-destructive px-5 py-2.5 text-sm font-semibold text-destructive-foreground">
              <Square className="h-4 w-4" /> বন্ধ করুন
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <input value={task} onChange={(e) => setTask(e.target.value)} placeholder="কী কাজ করছেন?"
              className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20" />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm">
                <option value="">— প্রজেক্ট নেই —</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
              <label className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 text-sm">
                <input type="checkbox" checked={billable} onChange={(e) => setBillable(e.target.checked)} />
                বিল-যোগ্য
              </label>
            </div>
            <div className="flex gap-2">
              <button onClick={start} className="btn-shine inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
                <Play className="h-4 w-4" /> শুরু
              </button>
              <button onClick={addManual} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold">
                <Plus className="h-4 w-4" /> ম্যানুয়াল
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">এন্ট্রিসমূহ</h2>
        {time.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">কোনো এন্ট্রি নেই।</div>
        ) : time.map((t) => {
          const p = projects.find((x) => x.id === t.project_id);
          return (
            <div key={t.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-2.5 animate-fade-in">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{t.task}</div>
                <div className="text-[11px] text-muted-foreground">
                  {p?.title || "—"} · {formatBnDateTime(t.created_at)}{!t.billable && " · নন-বিলেবল"}
                </div>
              </div>
              <div className="ml-3 flex items-center gap-2">
                <span className="font-mono text-sm font-semibold">{Math.floor(t.minutes/60)}h {t.minutes%60}m</span>
                <button onClick={() => { if (confirm("মুছবেন?")) freelancerStore.removeTime(t.id); }} className="text-destructive hover:opacity-70"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
