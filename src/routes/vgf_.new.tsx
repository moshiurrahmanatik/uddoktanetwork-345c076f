import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, FileText, Save, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AccountGuard } from "@/components/AccountGuard";
import { useAuth } from "@/hooks/use-auth";
import { STATUS_LABELS, type ProgramStatus } from "@/lib/vgf";
import { toast } from "sonner";

export const Route = createFileRoute("/vgf_/new")({
  head: () => ({ meta: [{ title: "নতুন ভি.জি.এফ কর্মসূচি তৈরি করুন" }] }),
  component: () => <AccountGuard allow="udyokta"><NewVgf /></AccountGuard>,
});

function NewVgf() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState<ProgramStatus>("draft");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { toast.error("লগইন প্রয়োজন"); return; }
    const trimmedName = name.trim();
    if (trimmedName.length < 2) { toast.error("কর্মসূচির নাম কমপক্ষে ২ অক্ষর দিন"); return; }
    if (trimmedName.length > 120) { toast.error("কর্মসূচির নাম ১২০ অক্ষরের মধ্যে রাখুন"); return; }
    const trimmedYear = year.trim();
    if (trimmedYear && !/^[\d০-৯]{4}\s*[-–]\s*[\d০-৯]{4}$/.test(trimmedYear)) {
      toast.error("অর্থবছর সঠিক ফরম্যাটে দিন (যেমন: ২০২৫-২০২৬)"); return;
    }
    setSaving(true);
    const { data, error } = await supabase.from("vgf_programs").insert({
      user_id: user.id,
      name: trimmedName,
      fiscal_year: trimmedYear || null,
      status,
      description: description.trim() || null,
    }).select().single();
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`"${trimmedName}" সফলভাবে তৈরি হয়েছে`);
    navigate({ to: "/vgf/$programId", params: { programId: data.id } });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/vgf" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> ফিরে যান
      </Link>

      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <FileText className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">নতুন ভি.জি.এফ কর্মসূচি তৈরি করুন</h1>
          <p className="text-sm text-muted-foreground">মানবিক সহায়তা কর্মসূচির তথ্য প্রদান করুন</p>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-card">
        <div>
          <label className="mb-1.5 block text-sm font-medium">কর্মসূচির নাম <span className="text-destructive">*</span></label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="যেমন: VGF ২০২৬, VGF ঈদ"
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">অর্থবছর</label>
          <input
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="যেমন: ২০২৫-২০২৬"
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
          <p className="mt-1 text-xs text-muted-foreground">উদাহরণ: ২০২৫-২০২৬ বা 2025-2026</p>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">অবস্থা</label>
          <div className="flex flex-wrap gap-2">
            {(["draft", "active", "completed"] as ProgramStatus[]).map((s) => {
              const tone = s === "draft" ? "border-primary bg-primary/5 text-primary"
                : s === "active" ? "border-success bg-success/5 text-success"
                : "border-destructive bg-destructive/5 text-destructive";
              const inactive = "border-border bg-background text-muted-foreground hover:bg-muted/50";
              return (
                <button
                  type="button"
                  key={s}
                  onClick={() => setStatus(s)}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${status === s ? tone : inactive}`}
                >
                  {STATUS_LABELS[s]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium">বিবরণ (ঐচ্ছিক)</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            placeholder="কর্মসূচি সম্পর্কে বিস্তারিত বিবরণ..."
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Link to="/vgf" className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/50">
            <X className="h-4 w-4" /> বাতিল
          </Link>
          <button type="submit" disabled={saving || !name.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-50">
            <Save className="h-4 w-4" /> {saving ? "তৈরি হচ্ছে..." : "কর্মসূচি তৈরি করুন"}
          </button>
        </div>
      </form>
    </div>
  );
}
