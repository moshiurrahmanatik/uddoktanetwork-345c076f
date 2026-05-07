import { useState } from "react";
import { Loader2, ScanLine, Pencil, X, ArrowLeft, Save } from "lucide-react";
import { NidScanner } from "@/components/nid/NidScanner";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { WARDS, bnToEn, type VgfProgram, type VgfBeneficiary } from "@/lib/vgf";

type Mode = "select" | "ocr" | "manual";

type Form = {
  name: string;
  parent_name: string;
  village: string;
  ward: string;
  date_of_birth: string;
  nid: string;
};

const empty: Form = { name: "", parent_name: "", village: "", ward: "১", date_of_birth: "", nid: "" };

function fileToDataUrl(f: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(f);
  });
}

export function AddBeneficiaryModal({
  program,
  existing,
  editing,
  onClose,
  onSaved,
}: {
  program: VgfProgram;
  existing: VgfBeneficiary[];
  editing?: VgfBeneficiary | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [mode, setMode] = useState<Mode>(editing ? "manual" : "select");
  const [form, setForm] = useState<Form>(
    editing
      ? {
          name: editing.name,
          parent_name: editing.parent_name ?? "",
          village: editing.village ?? "",
          ward: editing.ward,
          date_of_birth: editing.date_of_birth ?? "",
          nid: editing.nid ?? "",
        }
      : empty,
  );
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const isEditing = !!editing;

  const runOcr = async (files: FileList | null) => {
    if (!files?.length) return;
    setScanning(true);
    try {
      const arr = Array.from(files).slice(0, 2);
      const images = await Promise.all(arr.map(fileToDataUrl));
      const { data, error } = await supabase.functions.invoke("nid-ocr", { body: { images } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const d = data.data;
      setForm((p) => ({
        ...p,
        name: d.name || p.name,
        parent_name: d.parent_name || p.parent_name,
        date_of_birth: d.date_of_birth || p.date_of_birth,
        nid: d.nid || p.nid,
        village: d.address?.split(",")[0]?.trim() || p.village,
      }));
      setMode("manual");
      toast.success("তথ্য পাওয়া গেছে — যাচাই করে সংরক্ষণ করুন");
    } catch (e: any) {
      toast.error(e.message || "OCR ব্যর্থ");
    } finally {
      setScanning(false);
    }
  };

  const save = async () => {
    if (!form.name.trim() || !form.ward) { toast.error("নাম এবং ওয়ার্ড আবশ্যক"); return; }

    // ward limit check
    const limit = program.ward_limits?.[form.ward];
    const inWard = existing.filter((b) => b.ward === form.ward && b.id !== editing?.id).length;
    if (limit && inWard >= limit) {
      const ok = window.confirm(`এই ওয়ার্ডে সর্বোচ্চ ${limit} জন নির্ধারিত — ইতোমধ্যে ${inWard} জন আছে। তবু যোগ করবেন?`);
      if (!ok) return;
    }

    setSaving(true);
    try {
      if (isEditing) {
        const { error } = await supabase.from("vgf_beneficiaries").update({
          name: form.name.trim(),
          parent_name: form.parent_name.trim() || null,
          village: form.village.trim() || null,
          ward: form.ward,
          date_of_birth: form.date_of_birth.trim() || null,
          nid: form.nid.trim() || null,
        }).eq("id", editing!.id);
        if (error) throw error;
      } else {
        // auto token: max(token_no in this ward) + 1
        const wardTokens = existing.filter((b) => b.ward === form.ward).map((b) => b.token_no);
        const nextToken = wardTokens.length ? Math.max(...wardTokens) + 1 : 1;

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("লগইন প্রয়োজন");

        const { error } = await supabase.from("vgf_beneficiaries").insert({
          program_id: program.id,
          user_id: user.id,
          token_no: nextToken,
          name: form.name.trim(),
          parent_name: form.parent_name.trim() || null,
          village: form.village.trim() || null,
          ward: form.ward,
          date_of_birth: form.date_of_birth.trim() || null,
          nid: form.nid.trim() || null,
        });
        if (error) throw error;
      }
      toast.success(isEditing ? "আপডেট হয়েছে" : "যোগ করা হয়েছে");
      onSaved();
      onClose();
    } catch (e: any) {
      toast.error(e.message || "সংরক্ষণ ব্যর্থ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-card shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 flex items-center justify-between border-b border-border bg-card/95 px-5 py-4 backdrop-blur">
          <h3 className="text-base font-bold sm:text-lg">{isEditing ? "সুবিধাভোগী সম্পাদনা" : "নতুন সুবিধাভোগী যোগ করুন"}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-muted"><X className="h-5 w-5" /></button>
        </div>

        <div className="p-5">
          {mode === "select" && (
            <div className="space-y-4">
              <div className="text-center">
                <h4 className="text-base font-semibold">সুবিধাভোগীর তথ্য যোগ করুন</h4>
                <p className="mt-0.5 text-xs text-muted-foreground">এনআইডি কার্ডের ছবি থেকে অটো পূরণ অথবা ম্যানুয়ালি লিখুন</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button onClick={() => setMode("ocr")} className="group rounded-2xl border-2 border-dashed border-success/40 bg-success/5 p-6 text-center transition hover:border-success hover:bg-success/10">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-success text-white">
                    <ScanLine className="h-7 w-7" />
                  </div>
                  <div className="font-semibold">EkApp Smart OCR</div>
                  <div className="mt-1 text-xs text-muted-foreground">এনআইডি কার্ডের ছবি তুলুন, তথ্য অটো পূরণ হবে</div>
                </button>
                <button onClick={() => setMode("manual")} className="group rounded-2xl border-2 border-dashed border-border bg-muted/20 p-6 text-center transition hover:border-primary hover:bg-primary/5">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-foreground text-background">
                    <Pencil className="h-7 w-7" />
                  </div>
                  <div className="font-semibold">ম্যানুয়াল</div>
                  <div className="mt-1 text-xs text-muted-foreground">নিজে তথ্য লিখে পূরণ করুন</div>
                </button>
              </div>
            </div>
          )}

          {mode === "ocr" && (
            <div className="space-y-4">
              <button onClick={() => setMode("select")} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" /> ফিরে যান
              </button>
              <div className="rounded-2xl border-2 border-dashed border-success/40 bg-success/5 p-6 text-center sm:p-8">
                <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-success text-white">
                  <Camera className="h-8 w-8" />
                </div>
                <div className="font-semibold">এনআইডি কার্ডের ছবি তুলুন</div>
                <p className="mt-1 text-xs text-muted-foreground">এনআইডি কার্ডের সামনের পাশ বা উভয় পাশের ছবি তুলুন</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  capture="environment"
                  className="hidden"
                  onChange={(e) => runOcr(e.target.files)}
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={scanning}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-success px-5 py-2.5 text-sm font-semibold text-white shadow-card hover:opacity-90 disabled:opacity-60"
                >
                  {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadIcon className="h-4 w-4" />}
                  {scanning ? "পড়া হচ্ছে..." : "ছবি নির্বাচন করুন"}
                </button>
              </div>
              <button onClick={() => setMode("manual")} className="block w-full text-center text-sm text-primary hover:underline">
                ম্যানুয়ালি লিখতে চান?
              </button>
            </div>
          )}

          {mode === "manual" && (
            <div className="space-y-4">
              {!isEditing && (
                <button onClick={() => setMode("select")} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                  <ArrowLeft className="h-4 w-4" /> পেছনে
                </button>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="নাম *" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
                <Field label="পিতা/স্বামীর নাম" value={form.parent_name} onChange={(v) => setForm({ ...form, parent_name: v })} />
                <Field label="গ্রাম" value={form.village} onChange={(v) => setForm({ ...form, village: v })} />
                <div>
                  <label className="mb-1.5 block text-sm font-medium">ওয়ার্ড *</label>
                  <select
                    value={form.ward}
                    onChange={(e) => setForm({ ...form, ward: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
                  >
                    {WARDS.map((w) => <option key={w} value={w}>ওয়ার্ড - {w}</option>)}
                  </select>
                </div>
                <Field label="জন্ম তারিখ (DD/MM/YYYY)" value={form.date_of_birth} onChange={(v) => setForm({ ...form, date_of_birth: v })} placeholder="01/01/2000" />
                <Field label="এনআইডি নম্বর" value={form.nid} onChange={(v) => setForm({ ...form, nid: bnToEn(v).replace(/[^0-9]/g, "") })} placeholder="1234567890" />
              </div>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <button onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50">বাতিল</button>
                <button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {saving ? "সংরক্ষণ..." : "সংরক্ষণ করুন"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium">{label}</label>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
      />
    </div>
  );
}
