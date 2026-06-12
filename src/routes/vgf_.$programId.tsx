import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, FileText, Pencil, MapPin, Download, Plus, Search, Filter,
  Users, Trash2, Loader2, Check, FileSpreadsheet, FileDown, QrCode,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AccountGuard } from "@/components/AccountGuard";
import { toast } from "sonner";
import { confirm as confirmDlg } from "@/components/ConfirmDialog";
import { WARDS, STATUS_LABELS, STATUS_TONE, toBn, type VgfProgram, type VgfBeneficiary, type ProgramStatus } from "@/lib/vgf";
import { AddBeneficiaryModal } from "@/components/vgf/AddBeneficiaryModal";
import { WardLimitsModal, WardSummary } from "@/components/vgf/WardLimitsModal";
import { QrDistributeModal } from "@/components/vgf/QrDistributeModal";
import { exportToExcel, exportToPdf, exportMasterRoleExcel, exportMasterRolePdf, exportTokensPdf } from "@/lib/vgf-export";

export const Route = createFileRoute("/vgf_/$programId")({
  head: () => ({ meta: [{ title: "কর্মসূচির বিস্তারিত — VGF" }] }),
  component: () => <AccountGuard allow="udyokta"><Detail /></AccountGuard>,
});

function Detail() {
  const { programId } = Route.useParams();
  const navigate = useNavigate();
  const [program, setProgram] = useState<VgfProgram | null>(null);
  const [items, setItems] = useState<VgfBeneficiary[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [wardFilter, setWardFilter] = useState<string>("all");
  const [distFilter, setDistFilter] = useState<"all" | "done" | "pending">("all");
  const [showAdd, setShowAdd] = useState(false);
  const [showWardLimits, setShowWardLimits] = useState(false);
  const [showEditMeta, setShowEditMeta] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [editing, setEditing] = useState<VgfBeneficiary | null>(null);

  const refresh = async () => {
    const { data: p } = await supabase.from("vgf_programs").select("*").eq("id", programId).maybeSingle();
    if (!p) { toast.error("কর্মসূচি পাওয়া যায়নি"); navigate({ to: "/vgf" }); return; }
    setProgram(p as VgfProgram);
    const { data: bs } = await supabase
      .from("vgf_beneficiaries").select("*").eq("program_id", programId)
      .order("ward", { ascending: true }).order("token_no", { ascending: true });
    setItems((bs ?? []) as VgfBeneficiary[]);
    setLoading(false);
  };

  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, [programId]);

  const wardCounts = useMemo(() => {
    const m: Record<string, number> = {};
    items.forEach((b) => { m[b.ward] = (m[b.ward] ?? 0) + 1; });
    return m;
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((b) => {
      if (wardFilter !== "all" && b.ward !== wardFilter) return false;
      if (distFilter === "done" && !b.distributed) return false;
      if (distFilter === "pending" && b.distributed) return false;
      if (query) {
        const q = query.toLowerCase();
        if (!b.name.toLowerCase().includes(q) && !(b.nid ?? "").toLowerCase().includes(q) &&
            !(b.parent_name ?? "").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [items, query, wardFilter, distFilter]);

  const distributedCount = useMemo(() => items.filter((b) => b.distributed).length, [items]);

  const remove = async (id: string) => {
    if (!(await confirmDlg({ title: "সুবিধাভোগী মুছে ফেলবেন?", destructive: true, confirmText: "মুছুন" }))) return;
    const { error } = await supabase.from("vgf_beneficiaries").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("মুছে ফেলা হয়েছে");
    refresh();
  };

  const toggleDistributed = async (b: VgfBeneficiary) => {
    const { error } = await supabase.from("vgf_beneficiaries")
      .update({ distributed: !b.distributed, distributed_at: !b.distributed ? new Date().toISOString() : null })
      .eq("id", b.id);
    if (error) { toast.error(error.message); return; }
    refresh();
  };

  if (loading || !program) {
    return <div className="flex min-h-[40vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="relative rounded-2xl bg-gradient-to-br from-primary to-primary/80 p-5 text-primary-foreground shadow-elegant">
        <div className="flex flex-wrap items-start gap-3">
          <Link to="/vgf" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15 hover:bg-primary-foreground/25">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15"><FileText className="h-5 w-5" /></div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold sm:text-xl">{program.name}</h1>
              <span className={`rounded-full bg-foreground/15 px-2 py-0.5 text-[11px] font-medium`}>{STATUS_LABELS[program.status]}</span>
            </div>
            <div className="text-xs opacity-90">{program.fiscal_year || "—"}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setShowQr(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-success px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90">
              <QrCode className="h-3.5 w-3.5" /> QR বিতরণ
            </button>
            <button onClick={() => setShowEditMeta(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-foreground/15 px-3 py-1.5 text-xs font-semibold backdrop-blur hover:bg-foreground/25">
              <Pencil className="h-3.5 w-3.5" /> সম্পাদনা
            </button>
            <button onClick={() => setShowWardLimits(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-foreground/15 px-3 py-1.5 text-xs font-semibold hover:bg-foreground/25">
              <MapPin className="h-3.5 w-3.5" /> ওয়ার্ড সীমা
            </button>
            <div className="relative">
              <button onClick={() => setShowExportMenu((s) => !s)} className="inline-flex items-center gap-1.5 rounded-lg bg-foreground/15 px-3 py-1.5 text-xs font-semibold hover:bg-foreground/25">
                <Download className="h-3.5 w-3.5" /> এক্সপোর্ট
              </button>
              {showExportMenu && (
                <div className="absolute right-0 top-full z-20 mt-1 w-64 overflow-hidden rounded-lg border border-border bg-card text-foreground shadow-lg">
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground bg-muted/40">তালিকা (List)</div>
                  <button onClick={() => { setShowExportMenu(false); exportToPdf(program, items); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-muted">
                    <FileDown className="h-4 w-4 text-destructive" /> PDF ডাউনলোড
                  </button>
                  <button onClick={() => { setShowExportMenu(false); exportToExcel(program, items); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-muted">
                    <FileSpreadsheet className="h-4 w-4 text-success" /> Excel ডাউনলোড
                  </button>
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground bg-muted/40 border-t border-border">মাস্টার রোল (Master Role)</div>
                  <button onClick={() => { setShowExportMenu(false); exportMasterRolePdf(program, items); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-muted">
                    <FileDown className="h-4 w-4 text-destructive" /> PDF ডাউনলোড (Landscape)
                  </button>
                  <button onClick={() => { setShowExportMenu(false); exportMasterRoleExcel(program, items); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-muted">
                    <FileSpreadsheet className="h-4 w-4 text-success" /> Excel ডাউনলোড
                  </button>
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground bg-muted/40 border-t border-border">টোকেন (Token)</div>
                  <button onClick={() => { setShowExportMenu(false); exportTokensPdf(program, items); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-muted">
                    <FileDown className="h-4 w-4 text-destructive" /> PDF ডাউনলোড
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Distribution stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-border bg-card p-3 text-center shadow-card">
          <div className="text-[11px] text-muted-foreground">মোট</div>
          <div className="font-mono text-2xl font-bold">{toBn(items.length)}</div>
        </div>
        <div className="rounded-2xl border border-success/30 bg-success/5 p-3 text-center shadow-card">
          <div className="text-[11px] text-muted-foreground">বিতরণকৃত</div>
          <div className="font-mono text-2xl font-bold text-success">{toBn(distributedCount)}</div>
        </div>
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-center shadow-card">
          <div className="text-[11px] text-muted-foreground">বাকি</div>
          <div className="font-mono text-2xl font-bold text-destructive">{toBn(items.length - distributedCount)}</div>
        </div>
      </div>

      <WardSummary counts={wardCounts} limits={program.ward_limits || {}} />

      {/* Beneficiary list */}
      <div className="rounded-2xl border border-border bg-card shadow-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold"><Users className="h-4 w-4" /> সুবিধাভোগী তালিকা</h2>
          <button onClick={() => { setEditing(null); setShowAdd(true); }} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
            <Plus className="h-4 w-4" /> সুবিধাভোগী যোগ করুন
          </button>
        </div>

        <div className="flex flex-col gap-2 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="নাম বা এনআইডি দিয়ে খুঁজুন..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>
          <select value={wardFilter} onChange={(e) => setWardFilter(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary">
            <option value="all">সব ওয়ার্ড</option>
            {WARDS.map((w) => <option key={w} value={w}>ওয়ার্ড - {w}</option>)}
          </select>
          <select value={distFilter} onChange={(e) => setDistFilter(e.target.value as any)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary">
            <option value="all">সকল অবস্থা</option>
            <option value="done">বিতরণকৃত</option>
            <option value="pending">অবিতরণকৃত</option>
          </select>
        </div>

        <div className="px-4 pb-2 text-xs text-muted-foreground">{toBn(filtered.length)} জন সুবিধাভোগী পাওয়া গেছে</div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="mx-auto h-10 w-10 text-muted-foreground/60" />
            <p className="mt-3 text-sm text-muted-foreground">{items.length === 0 ? "এখনো সুবিধাভোগী যোগ করা হয়নি" : "ফিল্টারে মিলে এমন সুবিধাভোগী নেই"}</p>
          </div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3 text-left font-medium">ক্রমিক</th>
                    <th className="px-3 py-3 text-left font-medium">টোকেন নং</th>
                    <th className="px-3 py-3 text-left font-medium">নাম</th>
                    <th className="px-3 py-3 text-left font-medium">পিতা/স্বামীর নাম</th>
                    <th className="px-3 py-3 text-left font-medium">গ্রাম</th>
                    <th className="px-3 py-3 text-left font-medium">ওয়ার্ড</th>
                    <th className="px-3 py-3 text-left font-medium">জন্ম তারিখ</th>
                    <th className="px-3 py-3 text-left font-medium">এনআইডি</th>
                    <th className="px-3 py-3 text-center font-medium">পদক্ষেপ</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((b, i) => (
                    <tr key={b.id} className="border-t border-border hover:bg-muted/30">
                      <td className="px-3 py-2.5 font-mono">{toBn(i + 1)}</td>
                      <td className="px-3 py-2.5 font-mono">{toBn(b.token_no)}</td>
                      <td className="px-3 py-2.5 font-medium">{b.name}</td>
                      <td className="px-3 py-2.5">{b.parent_name || "—"}</td>
                      <td className="px-3 py-2.5">{b.village || "—"}</td>
                      <td className="px-3 py-2.5">ওয়ার্ড - {b.ward}</td>
                      <td className="px-3 py-2.5 font-mono">{b.date_of_birth || "—"}</td>
                      <td className="px-3 py-2.5 font-mono">{b.nid || "—"}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button onClick={() => toggleDistributed(b)} title="বিতরণ"
                            className={`rounded-md p-1.5 ${b.distributed ? "bg-success/15 text-success" : "bg-muted text-muted-foreground hover:bg-success/10 hover:text-success"}`}>
                            <Check className="h-4 w-4" />
                          </button>
                          <button onClick={() => { setEditing(b); setShowAdd(true); }} className="rounded-md bg-primary/10 p-1.5 text-primary hover:bg-primary/20">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button onClick={() => remove(b.id)} className="rounded-md bg-destructive/10 p-1.5 text-destructive hover:bg-destructive/20">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-border md:hidden">
              {filtered.map((b, i) => (
                <div key={b.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-muted-foreground">টোকেন #{toBn(b.token_no)} · ক্রমিক {toBn(i + 1)}</div>
                      <div className="font-semibold">{b.name}</div>
                      <div className="text-xs text-muted-foreground">{b.parent_name || "—"}</div>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">ওয়ার্ড - {b.ward}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <div><span className="text-muted-foreground">গ্রাম:</span> {b.village || "—"}</div>
                    <div><span className="text-muted-foreground">জন্ম:</span> {b.date_of_birth || "—"}</div>
                    <div className="col-span-2"><span className="text-muted-foreground">এনআইডি:</span> <span className="font-mono">{b.nid || "—"}</span></div>
                  </div>
                  <div className="mt-2 flex justify-end gap-1.5">
                    <button onClick={() => toggleDistributed(b)}
                      className={`rounded-md p-1.5 ${b.distributed ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"}`}>
                      <Check className="h-4 w-4" />
                    </button>
                    <button onClick={() => { setEditing(b); setShowAdd(true); }} className="rounded-md bg-primary/10 p-1.5 text-primary"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => remove(b.id)} className="rounded-md bg-destructive/10 p-1.5 text-destructive"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {showAdd && (
        <AddBeneficiaryModal
          program={program}
          existing={items}
          editing={editing}
          onClose={() => { setShowAdd(false); setEditing(null); }}
          onSaved={refresh}
        />
      )}
      {showWardLimits && (
        <WardLimitsModal program={program} onClose={() => setShowWardLimits(false)} onSaved={refresh} />
      )}
      {showEditMeta && (
        <EditMetaModal program={program} onClose={() => setShowEditMeta(false)} onSaved={refresh} />
      )}
      {showQr && (
        <QrDistributeModal program={program} items={items} onClose={() => setShowQr(false)} onChanged={refresh} />
      )}
    </div>
  );
}

function EditMetaModal({ program, onClose, onSaved }: { program: VgfProgram; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(program.name);
  const [year, setYear] = useState(program.fiscal_year ?? "");
  const [status, setStatus] = useState<ProgramStatus>(program.status);
  const [description, setDescription] = useState(program.description ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("vgf_programs").update({
      name: name.trim(), fiscal_year: year.trim() || null, status, description: description.trim() || null,
    }).eq("id", program.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("আপডেট হয়েছে"); onSaved(); onClose();
  };

  return (
    <div className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-black/50" onClick={onClose}>
      <div className="max-h-[calc(var(--visual-viewport-height)-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-4 text-base font-bold">কর্মসূচি সম্পাদনা</h3>
        <div className="space-y-3">
          <div><label className="mb-1 block text-sm font-medium">নাম</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" /></div>
          <div><label className="mb-1 block text-sm font-medium">অর্থবছর</label>
            <input value={year} onChange={(e) => setYear(e.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" /></div>
          <div><label className="mb-1 block text-sm font-medium">অবস্থা</label>
            <div className="flex flex-wrap gap-2">
              {(["draft", "active", "completed"] as ProgramStatus[]).map((s) => (
                <button key={s} type="button" onClick={() => setStatus(s)}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${status === s ? STATUS_TONE[s] + " border-transparent" : "border-border text-muted-foreground hover:bg-muted/50"}`}>
                  {STATUS_LABELS[s]}
                </button>
              ))}
            </div></div>
          <div><label className="mb-1 block text-sm font-medium">বিবরণ</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" /></div>
        </div>
        <div className="mt-4 flex justify-end gap-2 border-t border-border pt-4">
          <button onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm">বাতিল</button>
          <button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} সংরক্ষণ
          </button>
        </div>
      </div>
    </div>
  );
}
