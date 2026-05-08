import { useState } from "react";
import { Loader2, Send, Upload as UploadIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import type { Profile } from "@/hooks/use-profile";
import { QrUploadBridge } from "@/components/QrUploadBridge";
import { toast } from "sonner";

export function ApplyForm({
  profile,
  onSubmitted,
}: {
  profile: Profile | null;
  onSubmitted: () => void;
}) {
  const { user } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [method, setMethod] = useState(profile?.payment_method ?? "bKash");
  const [reference, setReference] = useState(profile?.payment_reference ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErr(null);
    setBusy(true);
    try {
      let screenshotUrl = profile?.payment_screenshot_url ?? null;
      if (file) {
        const ext = file.name.split(".").pop() || "jpg";
        const path = `${user.id}/${Date.now()}.${ext}`;
        const up = await supabase.storage.from("payment-proofs").upload(path, file, {
          upsert: true,
          contentType: file.type,
        });
        if (up.error) throw up.error;
        screenshotUrl = path;
      }
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          phone: phone.trim(),
          payment_method: method,
          payment_reference: reference.trim(),
          payment_screenshot_url: screenshotUrl,
          status: "pending",
          submitted_at: new Date().toISOString(),
          notes: null,
        })
        .eq("user_id", user.id);
      if (error) throw error;
      onSubmitted();
    } catch (e: any) {
      setErr(e?.message ?? "জমা দিতে সমস্যা হয়েছে");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="mx-auto max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6 shadow-card"
    >
      <div>
        <h2 className="text-xl font-bold">অ্যাকাউন্ট অনুমোদনের আবেদন</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          ওয়েবসাইট ব্যবহার করতে এডমিনের অনুমোদন প্রয়োজন। এককালীন ফি bKash/Nagad-এ পাঠিয়ে নিচের তথ্য দিন।
        </p>
      </div>

      <Field label="পূর্ণ নাম" value={fullName} onChange={setFullName} required />
      <Field label="মোবাইল নম্বর" value={phone} onChange={setPhone} required type="tel" />

      <div>
        <label className="text-sm font-medium">পেমেন্ট মাধ্যম</label>
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20"
        >
          <option value="bKash">bKash</option>
          <option value="Nagad">Nagad</option>
          <option value="Rocket">Rocket</option>
          <option value="Other">অন্যান্য</option>
        </select>
      </div>

      <Field
        label="ট্রানজ্যাকশন আইডি / রেফারেন্স"
        value={reference}
        onChange={setReference}
        required
      />

      <div>
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium">পেমেন্ট স্ক্রিনশট</label>
          <QrUploadBridge
            purpose="payment_proof"
            label="ফোন থেকে"
            onUploaded={async (url) => {
              try {
                const res = await fetch(url);
                const blob = await res.blob();
                const f = new File([blob], `pay-${Date.now()}.jpg`, { type: blob.type || "image/jpeg" });
                setFile(f);
                toast.success("ফোন থেকে ছবি গৃহীত হয়েছে");
              } catch { toast.error("ছবি লোড করা যায়নি"); }
            }}
          />
        </div>
        <label className="mt-1 flex h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-input bg-background hover:border-primary">
          <UploadIcon className="h-5 w-5 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">
            {file ? file.name : profile?.payment_screenshot_url ? "স্ক্রিনশট পরিবর্তন করুন (ঐচ্ছিক)" : "ছবি বেছে নিন"}
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>

      {err && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{err}</p>}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        আবেদন জমা দিন
      </button>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  type?: string;
}) {
  return (
    <div>
      <label className="text-sm font-medium">{label}</label>
      <input
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
    </div>
  );
}
