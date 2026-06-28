import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Loader2, Plus, ScanLine, Trash2, Pencil, Printer, X, Users, Search, FileDown, ChevronDown, Upload, ImageIcon, FileSpreadsheet, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountGuard } from "@/components/AccountGuard";
import { NidScanner, type NidScanResult } from "@/components/nid/NidScanner";
import { QrUploadBridge } from "@/components/QrUploadBridge";
import { toast } from "sonner";
import { confirm } from "@/components/ConfirmDialog";
import { renderOrgPrintHeader, PRINT_FONT_FAMILY, NIKOSH_FONT_CSS, orgStore } from "@/lib/org-store";

const toBn = (s: string | number | null | undefined) =>
  s == null ? "" : String(s).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);

export const Route = createFileRoute("/lists/$listId")({
  head: () => ({ meta: [{ title: "তালিকা সদস্য — উদ্যোক্তা নেটওয়ার্ক" }] }),
  component: () => <AccountGuard allow="udyokta"><ListDetailPage /></AccountGuard>,
});

type ListInfo = {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  extra_fields: { key: string; label: string }[];
};

type Member = {
  id: string;
  list_id: string;
  serial_no: number | null;
  name: string;
  parent_name: string | null;
  date_of_birth: string | null;
  nid: string | null;
  mobile: string | null;
  address: string | null;
  ward: string | null;
  photo_url: string | null;
  extra: Record<string, string>;
  notes: string | null;
  created_at: string;
};

function ListDetailPage() {
  const { listId } = Route.useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [list, setList] = useState<ListInfo | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [showScan, setShowScan] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [prefill, setPrefill] = useState<NidScanResult | null>(null);
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    const [{ data: l, error: le }, { data: m, error: me }] = await Promise.all([
      supabase.from("custom_lists").select("id,name,category,description,extra_fields").eq("id", listId).maybeSingle(),
      supabase.from("custom_list_members").select("*").eq("list_id", listId).order("serial_no", { ascending: true }).order("created_at", { ascending: true }),
    ]);
    if (le) toast.error(le.message);
    if (me) toast.error(me.message);
    if (!l) { toast.error("তালিকা পাওয়া যায়নি"); navigate({ to: "/lists" }); return; }
    setList({ ...(l as any), extra_fields: Array.isArray((l as any).extra_fields) ? (l as any).extra_fields : [] });
    setMembers(((m as any[]) || []).map((x) => ({ ...x, extra: x.extra || {} })));
    setLoading(false);
  };

  useEffect(() => { load(); }, [listId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter((x) => [x.name, x.parent_name, x.nid, x.mobile, x.address].filter(Boolean).join(" ").toLowerCase().includes(q));
  }, [members, search]);

  const removeOne = async (id: string) => {
    if (!(await confirm({ title: "সদস্য মুছে ফেলবেন?", destructive: true, confirmText: "মুছুন" }))) return;
    const { error } = await supabase.from("custom_list_members").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("মোছা হয়েছে");
    load();
  };

  const handleScan = (r: NidScanResult) => {
    setPrefill(r);
    setShowScan(false);
    setEditing(null);
    setShowForm(true);
  };

  const [printMenu, setPrintMenu] = useState(false);

  const printList = (layout: "a4-landscape" | "a4-portrait" | "thermal" = "a4-landscape", mode: "print" | "download" = "print") => {
    if (!list) return;
    const org = orgStore.get();
    const extras = list.extra_fields;
    const isThermal = layout === "thermal";
    setPrintMenu(false);

    let body = "";
    if (isThermal) {
      // 80mm thermal: stacked card list (no wide tables)
      body = filtered.map((m, i) => `
        <div class="t-card">
          <div class="t-row"><b>${esc(toBn(i + 1))}.</b> <span class="t-name">${esc(m.name)}</span></div>
          ${m.parent_name ? `<div class="t-row">পিতা/স্বামী: ${esc(m.parent_name)}</div>` : ""}
          ${m.date_of_birth ? `<div class="t-row">জন্ম: ${esc(toBn(m.date_of_birth))}</div>` : ""}
          ${m.nid ? `<div class="t-row">NID: ${esc(toBn(m.nid))}</div>` : ""}
          ${m.mobile ? `<div class="t-row">মোবাইল: ${esc(m.mobile)}</div>` : ""}
          ${m.address ? `<div class="t-row">ঠিকানা: ${esc(m.address)}</div>` : ""}
          ${extras.map((f) => m.extra?.[f.key] ? `<div class="t-row">${esc(f.label)}: ${esc(m.extra[f.key])}</div>` : "").join("")}
        </div>
      `).join("");
    } else {
      const rows = filtered.map((m, i) => `
        <tr>
          <td>${esc(toBn(i + 1))}</td>
          <td>${esc(m.name)}</td>
          <td>${esc(m.parent_name || "")}</td>
          <td>${esc(toBn(m.date_of_birth || ""))}</td>
          <td>${esc(toBn(m.nid || ""))}</td>
          <td>${esc(m.mobile || "")}</td>
          <td>${esc(m.address || "")}</td>
          ${extras.map((f) => `<td>${esc(m.extra?.[f.key] || "")}</td>`).join("")}
        </tr>
      `).join("");
      body = `<table>
        <thead><tr>
          <th>ক্রম</th><th>নাম</th><th>পিতা/স্বামী</th><th>জন্ম তারিখ</th><th>NID/জন্ম নিবন্ধন</th><th>মোবাইল</th><th>ঠিকানা</th>
          ${extras.map((f) => `<th>${esc(f.label)}</th>`).join("")}
        </tr></thead>
        <tbody>${rows || `<tr><td colspan="${7 + extras.length}" style="text-align:center;color:#888">কোনো সদস্য নেই</td></tr>`}</tbody>
      </table>`;
    }

    const pageCss = isThermal
      ? `@page{size:80mm auto;margin:3mm} body{width:74mm;margin:0;padding:2mm;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
         .t-card{border-bottom:1px dashed #000;padding:4px 0;page-break-inside:avoid}
         .t-row{line-height:1.35} .t-name{font-weight:700}
         h2{font-size:13px;margin:4px 0;text-align:center}
         .meta{font-size:10px;text-align:center;margin-bottom:4px}
         .org-print-header img,.org-print-header svg{max-width:60mm!important}`
      : `@page{size:A4 ${layout === "a4-portrait" ? "portrait" : "landscape"};margin:10mm}
         body{margin:18px}
         table{width:100%;border-collapse:collapse;font-size:11px;margin-top:8px}
         th,td{border:1px solid #444;padding:4px 6px;text-align:left;vertical-align:top}
         th{background:#f1f5f9}
         h2{margin:6px 0;text-align:center}
         .meta{font-size:11px;text-align:center;color:#444;margin-bottom:6px}`;

    const hint = mode === "download"
      ? `<div class="noprint" style="background:#fef3c7;border:1px solid #fbbf24;padding:8px;margin:8px 0;font-size:12px;border-radius:6px">📄 PDF হিসেবে সেভ করতে: প্রিন্ট ডায়ালগে গন্তব্য (Destination) থেকে <b>"Save as PDF"</b> বেছে নিন।</div>`
      : "";

    const docTitle = `${list.name}${isThermal ? " (80mm)" : ""}`;
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${esc(docTitle)}</title>
      <style>
        ${NIKOSH_FONT_CSS}
        body{font-family:${PRINT_FONT_FAMILY};color:#000}
        @media print{.noprint{display:none}}
        ${pageCss}
      </style></head><body>
      ${isThermal ? "" : renderOrgPrintHeader(org)}
      <h2>${esc(list.name)}</h2>
      <div class="meta">${list.category ? `${esc(list.category)} • ` : ""}মোট: ${filtered.length.toLocaleString("bn-BD")} জন • ${new Date().toLocaleDateString("bn-BD")}</div>
      ${hint}
      ${body}
      <div class="noprint" style="margin-top:14px;text-align:center">
        <button onclick="window.print()" style="padding:8px 16px;font-size:13px;cursor:pointer">প্রিন্ট / Save as PDF</button>
      </div>
      <script>window.onload=()=>{setTimeout(()=>window.print(),400)}</script>
      </body></html>`;
    const w = window.open("", "_blank", isThermal ? "width=420,height=700" : "width=900,height=700");
    if (!w) return toast.error("পপআপ ব্লক হয়েছে");
    w.document.open(); w.document.write(html); w.document.close();
  };

  const buildRows = () => {
    if (!list) return { headers: [] as string[], rows: [] as string[][] };
    const extras = list.extra_fields;
    const headers = ["ক্রম", "নাম", "পিতা/স্বামী", "জন্ম তারিখ", "NID/জন্ম নিবন্ধন", "মোবাইল", "ঠিকানা", ...extras.map((f) => f.label)];
    const rows = filtered.map((m, i) => [
      toBn(i + 1),
      m.name || "",
      m.parent_name || "",
      toBn(m.date_of_birth || ""),
      toBn(m.nid || ""),
      m.mobile || "",
      m.address || "",
      ...extras.map((f) => m.extra?.[f.key] || ""),
    ]);
    return { headers, rows };
  };

  const exportExcel = async () => {
    if (!list) return;
    setPrintMenu(false);
    const { headers, rows } = buildRows();
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws["!cols"] = headers.map((h) => ({ wch: Math.min(40, Math.max(10, h.length + 4)) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "তালিকা");
    XLSX.writeFile(wb, `${list.name}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportWord = () => {
    if (!list) return;
    setPrintMenu(false);
    const { headers, rows } = buildRows();
    const head = `<tr>${headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>`;
    const body = rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
    const html = `<!doctype html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"/>
      <title>${esc(list.name)}</title>
      <xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml>
      <style>
        @page WordSection1 { size: A4 landscape; margin: 1cm; }
        body { font-family: "Nikosh", "SolaimanLipi", "Noto Sans Bengali", sans-serif; }
        table { border-collapse: collapse; width: 100%; font-size: 11px; }
        th, td { border: 1px solid #444; padding: 4px 6px; text-align: left; }
        th { background: #f1f5f9; }
        h2 { text-align: center; margin: 6px 0; }
        .meta { text-align: center; font-size: 11px; color: #444; margin-bottom: 8px; }
      </style></head><body>
      <h2>${esc(list.name)}</h2>
      <div class="meta">${list.category ? `${esc(list.category)} • ` : ""}মোট: ${rows.length} জন • ${new Date().toLocaleDateString("bn-BD")}</div>
      <table><thead>${head}</thead><tbody>${body}</tbody></table>
    </body></html>`;
    const blob = new Blob(["\ufeff", html], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${list.name}-${new Date().toISOString().slice(0, 10)}.doc`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };


  if (loading || !list) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-5">
      <div>
        <Link to="/lists" className="mb-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> তালিকাসমূহ
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Users className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold sm:text-2xl">{list.name}</h1>
            <div className="text-xs text-muted-foreground sm:text-sm">
              {list.category && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{list.category}</span>}
              <span className="ml-2">মোট সদস্য: <b>{members.length.toLocaleString("bn-BD")}</b></span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setShowScan(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-success px-3 py-2 text-sm font-semibold text-white hover:opacity-90">
              <ScanLine className="h-4 w-4" /> স্ক্যান করে যোগ
            </button>
            <button onClick={() => { setEditing(null); setPrefill(null); setShowForm(true); }} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
              <Plus className="h-4 w-4" /> ম্যানুয়াল যোগ
            </button>
            <div className="relative">
              <button onClick={() => setPrintMenu((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted">
                <Printer className="h-4 w-4" /> প্রিন্ট / PDF <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {printMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setPrintMenu(false)} />
                  <div className="absolute right-0 z-50 mt-1 w-60 overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-lg">
                    <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">প্রিন্ট লেআউট</div>
                    <button onClick={() => printList("a4-landscape", "print")} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                      <Printer className="h-4 w-4" /> A4 ল্যান্ডস্কেপ (টেবিল)
                    </button>
                    <button onClick={() => printList("a4-portrait", "print")} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                      <Printer className="h-4 w-4" /> A4 পোর্ট্রেট
                    </button>
                    <button onClick={() => printList("thermal", "print")} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                      <Printer className="h-4 w-4" /> থার্মাল ৮০মিমি
                    </button>
                    <div className="my-1 border-t border-border" />
                    <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">PDF ডাউনলোড</div>
                    <button onClick={() => printList("a4-landscape", "download")} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                      <FileDown className="h-4 w-4" /> A4 PDF সেভ
                    </button>
                    <button onClick={() => printList("thermal", "download")} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                      <FileDown className="h-4 w-4" /> ৮০মিমি PDF সেভ
                    </button>
                    <div className="my-1 border-t border-border" />
                    <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">অন্যান্য ফরম্যাট</div>
                    <button onClick={exportExcel} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                      <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel (.xlsx) ডাউনলোড
                    </button>
                    <button onClick={exportWord} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                      <FileText className="h-4 w-4 text-blue-600" /> Word (.doc) ডাউনলোড
                    </button>

                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="নাম / NID / মোবাইল / ঠিকানা দিয়ে খুঁজুন"
          className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-10 text-center">
          <Users className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">{members.length === 0 ? "কোনো সদস্য নেই। স্ক্যান করে বা ম্যানুয়ালি যোগ করুন।" : "মিল পাওয়া যায়নি।"}</p>
        </div>
      ) : (
        <>
          {/* Mobile: card list */}
          <div className="space-y-2 sm:hidden">
            {filtered.map((m, i) => (
              <div key={m.id} className="rounded-xl border border-border bg-card p-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {(i + 1).toLocaleString("bn-BD")}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{m.name}</div>
                    {m.parent_name && <div className="truncate text-xs text-muted-foreground">পিতা/স্বামী: {m.parent_name}</div>}
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      {m.date_of_birth && <span className="font-mono">জন্ম: {toBn(m.date_of_birth)}</span>}
                      {m.nid && <span className="font-mono">NID: {toBn(m.nid)}</span>}
                      {m.mobile && <span className="font-mono">📱 {m.mobile}</span>}
                    </div>
                    {m.address && <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{m.address}</div>}
                    {list.extra_fields.some((f) => m.extra?.[f.key]) && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {list.extra_fields.filter((f) => m.extra?.[f.key]).map((f) => (
                          <span key={f.key} className="rounded bg-muted px-1.5 py-0.5 text-[10px]">{f.label}: {m.extra[f.key]}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button onClick={() => { setEditing(m); setPrefill(null); setShowForm(true); }} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" title="সম্পাদনা">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => removeOne(m.id)} className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" title="মুছুন">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop/tablet: table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card sm:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs">
                <tr>
                  <th className="px-3 py-2 text-left">ক্রম</th>
                  <th className="px-3 py-2 text-left">নাম</th>
                  <th className="px-3 py-2 text-left">পিতা/স্বামী</th>
                  <th className="px-3 py-2 text-left">জন্ম তারিখ</th>
                  <th className="px-3 py-2 text-left">NID/জন্ম নিবন্ধন</th>
                  <th className="px-3 py-2 text-left">মোবাইল</th>
                  <th className="px-3 py-2 text-left">ঠিকানা</th>
                  {list.extra_fields.map((f) => <th key={f.key} className="px-3 py-2 text-left">{f.label}</th>)}
                  <th className="px-3 py-2 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m, i) => (
                  <tr key={m.id} className="border-t border-border hover:bg-muted/30">
                    <td className="px-3 py-2 text-xs text-muted-foreground">{toBn(i + 1)}</td>
                    <td className="px-3 py-2 font-medium">{m.name}</td>
                    <td className="px-3 py-2 text-xs">{m.parent_name || "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs">{m.date_of_birth ? toBn(m.date_of_birth) : "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs">{m.nid ? toBn(m.nid) : "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs">{m.mobile || "—"}</td>
                    <td className="px-3 py-2 text-xs">{m.address || "—"}</td>
                    {list.extra_fields.map((f) => <td key={f.key} className="px-3 py-2 text-xs">{m.extra?.[f.key] || "—"}</td>)}
                    <td className="px-3 py-2 text-right">
                      <button onClick={() => { setEditing(m); setPrefill(null); setShowForm(true); }} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" title="সম্পাদনা">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => removeOne(m.id)} className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" title="মুছুন">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {showScan && (
        <div
          className="vv-fixed z-[100] flex items-center justify-center overflow-hidden bg-black/55 px-4 py-5 backdrop-blur-[1px] sm:px-6 sm:py-8"
          style={{
            paddingTop: "max(1.25rem, env(safe-area-inset-top))",
            paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))",
            paddingLeft: "max(1rem, env(safe-area-inset-left))",
            paddingRight: "max(1rem, env(safe-area-inset-right))",
          }}
          onClick={() => setShowScan(false)}
        >
          <div
            className="flex w-full max-w-2xl flex-col overflow-hidden rounded-[1.6rem] bg-card shadow-2xl ring-1 ring-black/5 animate-scale-in"
            style={{ maxHeight: "calc(var(--visual-viewport-height) - max(2.5rem, env(safe-area-inset-top) + env(safe-area-inset-bottom) + 2.5rem))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-card px-4 py-3 sm:px-6 sm:py-4"
            >
              <h2 className="min-w-0 truncate text-base font-bold sm:text-xl">NID / জন্ম নিবন্ধন স্ক্যান করুন</h2>
              <button onClick={() => setShowScan(false)} className="shrink-0 rounded-full p-2 hover:bg-muted" aria-label="বন্ধ করুন"><X className="h-5 w-5" /></button>
            </div>
            <div
              className="vv-scroll-y min-h-0 flex-1 px-4 py-4 sm:px-6 sm:py-5"
              style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
            >
              <p className="mb-4 text-sm leading-relaxed text-muted-foreground">স্ক্যানের পর তথ্য রিভিউ করে তালিকায় যোগ হবে।</p>
              <NidScanner
                source={`list:${list.id}`}
                saveToDb={false}
                requireReview
                singleSide={false}
                onResult={handleScan}
              />
            </div>
          </div>
        </div>
      )}

      {showForm && user && (
        <MemberForm
          list={list}
          editing={editing}
          prefill={prefill}
          userId={user.id}
          onClose={() => { setShowForm(false); setEditing(null); setPrefill(null); }}
          onSaved={() => { setShowForm(false); setEditing(null); setPrefill(null); load(); }}
        />
      )}
    </div>
  );
}

function MemberForm({ list, editing, prefill, userId, onClose, onSaved }: {
  list: ListInfo;
  editing: Member | null;
  prefill: NidScanResult | null;
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? prefill?.name ?? "");
  const [parentName, setParentName] = useState(editing?.parent_name ?? prefill?.parent_name ?? "");
  const [dob, setDob] = useState(editing?.date_of_birth ?? prefill?.date_of_birth ?? "");
  const [nid, setNid] = useState(editing?.nid ?? prefill?.nid ?? "");
  const [mobile, setMobile] = useState(editing?.mobile ?? "");
  const [address, setAddress] = useState(editing?.address ?? prefill?.address ?? "");
  const [ward, setWard] = useState(editing?.ward ?? "");
  const [photoUrl, setPhotoUrl] = useState<string>(editing?.photo_url ?? "");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [extra, setExtra] = useState<Record<string, string>>(editing?.extra ?? {});
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [saving, setSaving] = useState(false);

  const uploadPhotoFile = async (file: File) => {
    setUploadingPhoto(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${userId}/list-members/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("mobile-uploads").upload(path, file, { upsert: false, contentType: file.type });
      if (upErr) throw upErr;
      const { data: signed } = await supabase.storage.from("mobile-uploads").createSignedUrl(path, 60 * 60 * 24 * 365);
      if (!signed?.signedUrl) throw new Error("URL তৈরি ব্যর্থ");
      setPhotoUrl(signed.signedUrl);
      toast.success("ছবি আপলোড হয়েছে");
    } catch (e: any) {
      toast.error(e?.message ?? "আপলোড ব্যর্থ");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const save = async () => {
    if (!name.trim()) return toast.error("নাম দিন");
    setSaving(true);
    const payload = {
      list_id: list.id,
      user_id: userId,
      name: name.trim(),
      parent_name: parentName.trim() || null,
      date_of_birth: dob.trim() || null,
      nid: nid.trim() || null,
      mobile: mobile.trim() || null,
      address: address.trim() || null,
      ward: ward.trim() || null,
      photo_url: photoUrl || null,
      extra,
      notes: notes.trim() || null,
      source: prefill ? "nid_scan" : (editing ? "manual_edit" : "manual"),
    };
    const { error } = editing
      ? await supabase.from("custom_list_members").update(payload).eq("id", editing.id)
      : await supabase.from("custom_list_members").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(editing ? "আপডেট হয়েছে" : "সদস্য যোগ হয়েছে");
    onSaved();
  };

  return (
    <div className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-black/50" onClick={onClose}>
      <div className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
          <h2 className="text-base font-bold sm:text-lg">{editing ? "সদস্য সম্পাদনা" : "নতুন সদস্য"}{prefill && <span className="ml-2 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-medium text-success">স্ক্যান থেকে</span>}</h2>
          <button onClick={onClose} className="rounded p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="নাম *" value={name} onChange={setName} />
            <Field label="পিতা/স্বামী" value={parentName} onChange={setParentName} />
            <Field label="জন্ম তারিখ" value={dob} onChange={setDob} />
            <Field label="NID / জন্ম নিবন্ধন" value={nid} onChange={setNid} />
            <Field label="মোবাইল" value={mobile} onChange={setMobile} />
            <Field label="ওয়ার্ড" value={ward} onChange={setWard} />
            <Field label="ঠিকানা" value={address} onChange={setAddress} full />

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-muted-foreground">ছবি (ঐচ্ছিক)</label>
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-border bg-muted/20 p-3">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-card">
                  {photoUrl ? (
                    <img src={photoUrl} alt="member" className="h-full w-full object-cover" />
                  ) : (
                    <ImageIcon className="h-6 w-6 text-muted-foreground" />
                  )}
                </div>
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadPhotoFile(f); e.currentTarget.value = ""; }}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploadingPhoto}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:bg-muted disabled:opacity-50"
                  >
                    {uploadingPhoto ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    কম্পিউটার থেকে
                  </button>
                  <QrUploadBridge
                    purpose={`list-member:${list.id}`}
                    label="ফোন থেকে আপলোড"
                    onUploaded={(url) => setPhotoUrl(url)}
                    onCleared={() => setPhotoUrl("")}
                  />
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoUrl("")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> মুছুন
                    </button>
                  )}
                </div>
              </div>
            </div>

            {list.extra_fields.map((f) => (
              <Field
                key={f.key}
                label={f.label}
                value={extra[f.key] || ""}
                onChange={(v) => setExtra((p) => ({ ...p, [f.key]: v }))}
              />
            ))}

            <Field label="মন্তব্য" value={notes} onChange={setNotes} full />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-4 py-3 sm:px-5">
          <button onClick={onClose} type="button" className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50">বাতিল</button>
          <button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            সংরক্ষণ
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, full }: { label: string; value: string; onChange: (v: string) => void; full?: boolean }) {
  return (
    <div className={full ? "sm:col-span-2" : ""}>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
      />
    </div>
  );
}

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
