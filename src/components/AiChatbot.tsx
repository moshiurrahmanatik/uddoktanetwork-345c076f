import { useEffect, useRef, useState } from "react";
import { X, Send, Loader2, Sparkles, ImageIcon, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { QrUploadBridge } from "@/components/QrUploadBridge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };
type Msg = { role: "user" | "assistant"; content: string | ContentPart[]; preview?: string };

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-chat`;

const SUGGESTIONS = [
  "জন্ম নিবন্ধন কোথায় পাব?",
  "ট্যাক্স রিপোর্ট কিভাবে এক্সপোর্ট করব?",
  "রিচার্জ কিভাবে করব?",
  "ভি.জি.এফ. তালিকা কোথায়?",
];

export function AiChatbot() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "আসসালামু আলাইকুম! আমি এই ওয়েবসাইটের AI সহায়ক। কী জানতে চান? ছবিও পাঠাতে পারেন।" },
  ]);
  const [loading, setLoading] = useState(false);
  const [attached, setAttached] = useState<{ url: string; preview: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  if (!user) return null;

  const onLocalFile = async (file: File) => {
    if (!file.type.startsWith("image/")) { toast.error("শুধু ছবি"); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error("১০MB এর কম"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string;
      setAttached({ url, preview: url });
    };
    reader.readAsDataURL(file);
  };

  const onQrUploaded = async (_signed: string, filePath: string) => {
    // Get a long-lived signed url to send to AI; convert to base64 for reliability
    const { data } = await supabase.storage.from("mobile-uploads").download(filePath);
    if (!data) { toast.error("ছবি লোড ব্যর্থ"); return; }
    const blob = data;
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string;
      setAttached({ url, preview: url });
      toast.success("ছবি যুক্ত হয়েছে");
    };
    reader.readAsDataURL(blob);
  };

  const send = async (text: string) => {
    const t = text.trim();
    if ((!t && !attached) || loading) return;

    const userContent: string | ContentPart[] = attached
      ? [
          ...(t ? [{ type: "text" as const, text: t }] : []),
          { type: "image_url" as const, image_url: { url: attached.url } },
        ]
      : t;

    const userMsg: Msg = { role: "user", content: userContent, preview: attached?.preview };
    const next: Msg[] = [...messages, userMsg];
    setMessages(next);
    setInput("");
    setAttached(null);
    setLoading(true);

    // Strip preview field before sending
    const apiMessages = next.map(({ role, content }) => ({ role, content }));

    try {
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ messages: apiMessages }),
      });

      if (!resp.ok || !resp.body) {
        const errJson = await resp.json().catch(() => ({ error: "ত্রুটি হয়েছে।" }));
        setMessages((p) => [...p, { role: "assistant", content: errJson.error || "ত্রুটি হয়েছে।" }]);
        setLoading(false);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let so_far = "";
      let done = false;
      setMessages((p) => [...p, { role: "assistant", content: "" }]);

      while (!done) {
        const { done: d, value } = await reader.read();
        if (d) break;
        buf += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;
          const s = line.slice(6).trim();
          if (s === "[DONE]") { done = true; break; }
          try {
            const parsed = JSON.parse(s);
            const c = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (c) {
              so_far += c;
              setMessages((p) => p.map((m, i) => i === p.length - 1 ? { ...m, content: so_far } : m));
            }
          } catch { buf = line + "\n" + buf; break; }
        }
      }
    } catch {
      setMessages((p) => [...p, { role: "assistant", content: "নেটওয়ার্ক ত্রুটি।" }]);
    } finally {
      setLoading(false);
    }
  };

  const renderContent = (m: Msg) => {
    const text = typeof m.content === "string"
      ? m.content
      : m.content.filter((p) => p.type === "text").map((p) => (p as { text: string }).text).join("");
    return (
      <>
        {m.preview && (
          <img src={m.preview} alt="" className="mb-1 max-h-40 rounded-lg" />
        )}
        {text || (loading ? "..." : "")}
      </>
    );
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="AI সহায়ক"
          className="fixed bottom-24 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-primary to-emerald-500 text-primary-foreground shadow-elegant transition-transform hover:scale-105 md:bottom-6"
        >
          <Sparkles className="h-6 w-6" />
        </button>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 z-50 flex h-[70vh] max-h-[600px] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-elegant md:bottom-6 md:right-6">
          <div className="flex items-center gap-2 border-b border-border bg-gradient-to-r from-primary/10 to-emerald-500/10 px-3 py-2.5">
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="flex-1 text-sm font-semibold">AI সহায়ক</span>
            <button onClick={() => setOpen(false)} aria-label="বন্ধ" className="rounded-md p-1 hover:bg-muted">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                }`}>
                  {renderContent(m)}
                </div>
              </div>
            ))}
            {messages.length === 1 && (
              <div className="space-y-1.5 pt-1">
                <p className="px-1 text-xs text-muted-foreground">প্রস্তাবিত প্রশ্ন:</p>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="block w-full rounded-lg border border-border bg-card px-3 py-1.5 text-left text-xs hover:bg-muted"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          {attached && (
            <div className="flex items-center gap-2 border-t border-border bg-muted/40 px-2 py-1.5">
              <img src={attached.preview} alt="" className="h-10 w-10 rounded-md object-cover" />
              <span className="flex-1 text-xs text-muted-foreground">ছবি যুক্ত — পাঠাতে প্রশ্ন লিখুন</span>
              <button
                onClick={() => setAttached(null)}
                className="rounded-md p-1 text-destructive hover:bg-destructive/10"
                aria-label="সরান"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="flex items-center gap-1.5 border-t border-border p-2"
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && onLocalFile(e.target.files[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-primary hover:bg-primary/10"
              title="ছবি যুক্ত করুন"
              aria-label="ছবি যুক্ত করুন"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <QrUploadBridge purpose="application" onUploaded={onQrUploaded} compact label="ফোন থেকে" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={attached ? "ছবি সম্পর্কে প্রশ্ন..." : "প্রশ্ন লিখুন..."}
              className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              disabled={loading}
            />
            <Button type="submit" size="icon" disabled={loading || (!input.trim() && !attached)}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </form>
        </div>
      )}
    </>
  );
}
