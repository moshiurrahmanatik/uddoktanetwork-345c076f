import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MessageSquare, Send, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { useAuth } from "@/hooks/use-auth";
import { sendAdminAlert } from "@/lib/admin-alerts.functions";

import { formatBnDateTime } from "@/lib/utils";
export const Route = createFileRoute("/complaints")({
  component: ComplaintsPage,
  head: () => ({ meta: [
    { title: "অভিযোগ ও আবেদন | উদ্যোক্তা নেটওয়ার্ক" },
    { name: "description", content: "নাগরিক অভিযোগ ও আবেদন জমা ও ব্যবস্থাপনা" },
  ]}),
});

type Row = {
  id: string;
  category: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
  email: string | null;
};

const COMPLAINT_TAG = "[COMPLAINT]";

function ComplaintsPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ subject: "", message: "", citizenName: "", citizenPhone: "", category: "general" });

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("feedback").select("id,category,subject,message,status,created_at,email").eq("user_id", user?.id || "").order("created_at", { ascending: false }).limit(100);
    setRows(((data as any[]) || []).filter((r) => r.subject?.startsWith(COMPLAINT_TAG)));
    setLoading(false);
  };
  useEffect(() => { if (user) load(); }, [user]);

  const submit = async () => {
    if (!form.subject.trim() || !form.message.trim()) return toast.error("বিষয় ও বিবরণ দিন");
    setSending(true);
    const subj = `${COMPLAINT_TAG} ${form.subject}`.slice(0, 200);
    const msg = `নাম: ${form.citizenName || "—"}\nফোন: ${form.citizenPhone || "—"}\n\n${form.message}`.slice(0, 5000);
    const { error } = await supabase.from("feedback").insert({
      user_id: user?.id || null,
      email: user?.email || null,
      category: form.category,
      subject: subj,
      message: msg,
      page_url: window.location.href,
      user_agent: navigator.userAgent,
    });
    setSending(false);
    if (error) return toast.error(error.message);
    toast.success("অভিযোগ জমা হয়েছে");
    sendAdminAlert({ data: {
      kind: "complaint",
      title: "নতুন অভিযোগ/আবেদন",
      body: `ধরন: ${form.category}\nবিষয়: ${form.subject}\nনাগরিক: ${form.citizenName || "—"} (${form.citizenPhone || "—"})\n\n${form.message.slice(0, 500)}`,
      link: "/admin",
    }}).catch(() => {});
    setForm({ subject: "", message: "", citizenName: "", citizenPhone: "", category: "general" });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"><MessageSquare className="h-6 w-6" /></div>
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">অভিযোগ ও আবেদন</h1>
          <p className="text-xs text-muted-foreground">নাগরিক সেবার অভিযোগ ট্র্যাকিং</p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-3 font-semibold">নতুন অভিযোগ জমা দিন</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><Label>নাগরিকের নাম</Label><Input value={form.citizenName} onChange={(e) => setForm({ ...form, citizenName: e.target.value })} /></div>
          <div><Label>ফোন</Label><Input value={form.citizenPhone} onChange={(e) => setForm({ ...form, citizenPhone: e.target.value })} /></div>
          <div className="sm:col-span-2"><Label>বিষয়</Label><Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="সংক্ষেপে অভিযোগ" /></div>
          <div>
            <Label>ধরন</Label>
            <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="general">সাধারণ</SelectItem>
                <SelectItem value="bug">সেবা সমস্যা</SelectItem>
                <SelectItem value="feature">নতুন আবেদন</SelectItem>
                <SelectItem value="question">জিজ্ঞাসা</SelectItem>
                <SelectItem value="other">অন্যান্য</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2"><Label>বিস্তারিত বিবরণ</Label><Textarea rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
        </div>
        <Button className="mt-3" disabled={sending} onClick={submit}>
          {sending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />} জমা দিন
        </Button>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <h2 className="mb-3 font-semibold">পূর্ববর্তী অভিযোগ ({rows.length})</h2>
        {loading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon={MessageSquare} title="কোনো অভিযোগ নেই" description="উপর থেকে নতুন অভিযোগ জমা দিন" />
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{r.subject.replace(COMPLAINT_TAG, "").trim()}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{formatBnDateTime(r.created_at)} • {r.category}</div>
                    <pre className="mt-2 whitespace-pre-wrap text-xs">{r.message}</pre>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">{r.status}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
