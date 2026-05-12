import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  BabyIcon, ClipboardList, Database, FileText, HandHeart, Layers, Loader2,
  Plus, Receipt, ScanLine, UserSquare2, Users, Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { FeatureBrowser } from "@/components/admin/FeatureBrowser";
import { adminAdjustWallet, ADMIN_TABLES } from "@/lib/admin.functions";

type TabKey =
  | "applications"
  | "ledger"
  | "customers"
  | "birth"
  | "voters"
  | "tax"
  | "vgf_programs"
  | "vgf_beneficiaries"
  | "lists"
  | "list_members"
  | "nid"
  | "uploads"
  | "wallet"
  | "wallet_tx"
  | "recharge"
  | "audit";

const TABS: {
  k: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  table: (typeof ADMIN_TABLES)[number];
  color: string;
  desc: string;
}[] = [
  { k: "applications", label: "আবেদন ট্র্যাকিং", icon: ClipboardList, table: "applications", color: "from-blue-500 to-blue-600", desc: "সব সেবা আবেদনের অবস্থা" },
  { k: "ledger", label: "দৈনিক হিসাব", icon: Wallet, table: "ledger_entries", color: "from-emerald-500 to-emerald-600", desc: "আয়-ব্যয় ও রসিদ" },
  { k: "customers", label: "গ্রাহক CRM", icon: UserSquare2, table: "customers", color: "from-amber-500 to-orange-500", desc: "গ্রাহক প্রোফাইল" },
  { k: "birth", label: "জন্ম নিবন্ধন", icon: BabyIcon, table: "birth_records", color: "from-pink-500 to-rose-500", desc: "জন্ম রেজিস্টার" },
  { k: "voters", label: "ভোটার তালিকা", icon: Users, table: "voter_records", color: "from-purple-500 to-purple-600", desc: "ভোটার ডেটাবেস" },
  { k: "tax", label: "ট্যাক্স / কর", icon: Receipt, table: "tax_records", color: "from-yellow-500 to-amber-600", desc: "করদাতা তালিকা" },
  { k: "vgf_programs", label: "ভিজিএফ প্রোগ্রাম", icon: HandHeart, table: "vgf_programs", color: "from-teal-500 to-cyan-600", desc: "ত্রাণ প্রোগ্রাম" },
  { k: "vgf_beneficiaries", label: "ভিজিএফ উপকারভোগী", icon: HandHeart, table: "vgf_beneficiaries", color: "from-cyan-500 to-blue-600", desc: "উপকারভোগী তালিকা" },
  { k: "lists", label: "কাস্টম তালিকা", icon: Layers, table: "custom_lists", color: "from-indigo-500 to-indigo-600", desc: "ব্যবহারকারীর তালিকা" },
  { k: "list_members", label: "তালিকা সদস্য", icon: Layers, table: "custom_list_members", color: "from-indigo-400 to-indigo-500", desc: "সদস্যবৃন্দ" },
  { k: "nid", label: "NID স্ক্যান", icon: ScanLine, table: "nid_scans", color: "from-fuchsia-500 to-pink-600", desc: "NID OCR ইতিহাস" },
  { k: "uploads", label: "আপলোড", icon: FileText, table: "uploads", color: "from-slate-500 to-slate-600", desc: "আপলোডকৃত ফাইল" },
  { k: "wallet", label: "ওয়ালেট", icon: Wallet, table: "user_wallets", color: "from-green-500 to-emerald-600", desc: "ব্যালেন্স" },
  { k: "wallet_tx", label: "ওয়ালেট লেনদেন", icon: Wallet, table: "wallet_transactions", color: "from-green-400 to-teal-500", desc: "লেনদেন ইতিহাস" },
  { k: "recharge", label: "রিচার্জ অনুরোধ", icon: Wallet, table: "recharge_requests", color: "from-orange-500 to-red-500", desc: "রিচার্জ ইতিহাস" },
  { k: "audit", label: "অডিট লগ", icon: Database, table: "audit_logs", color: "from-zinc-500 to-zinc-600", desc: "সব পরিবর্তন লগ" },
];

export function UserWorkspace({ userId, label }: { userId: string; label?: string }) {
  const [tab, setTab] = useState<TabKey | null>(null);
  const active = tab ? TABS.find((t) => t.k === tab) ?? null : null;

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-card">
      <div className="border-b border-border bg-gradient-to-r from-primary/5 via-background to-background px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <UserSquare2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground sm:text-lg">ইউজার ওয়ার্কস্পেস</h2>
              <p className="text-[11px] text-muted-foreground">
                {label ? <>"{label}" এর </> : "নির্বাচিত ইউজারের "} সকল ডেটা — দেখুন, যোগ করুন, এডিট ও মুছুন
              </p>
            </div>
          </div>
          <WalletAdjust userId={userId} />
        </div>
      </div>

      {!active ? (
        <div className="p-4 sm:p-6">
          <div className="mb-3 text-xs font-semibold text-muted-foreground">যে ফাংশনে কাজ করতে চান নির্বাচন করুন</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {TABS.map(({ k, label, icon: Icon, color, desc }) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className="group relative overflow-hidden rounded-2xl border border-border bg-card p-4 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-elegant"
              >
                <div className={`mb-2.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${color} text-white shadow-glow`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="text-sm font-bold text-foreground">{label}</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">{desc}</div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-gradient-to-r from-primary to-primary/60 transition-transform group-hover:scale-x-100" />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-4 sm:p-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setTab(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs hover:bg-muted"
              >
                ← সব ফাংশন
              </button>
              <div className={`inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${active.color} text-white`}>
                <active.icon className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-bold sm:text-base">{active.label}</h3>
            </div>
          </div>
          <div className="md:max-h-[70vh] md:overflow-y-auto">
            <FeatureBrowser
              key={active.k + userId}
              filterUserId={userId}
              table={active.table}
              fallbackTitle={active.label}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function WalletAdjust({ userId }: { userId: string }) {
  const fn = useServerFn(adminAdjustWallet);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const m = useMutation({
    mutationFn: async () => {
      const n = Number(amount);
      if (!n) throw new Error("পরিমাণ দিন");
      try {
        return await fn({ data: { userId, amount: n, note: note || undefined } });
      } catch (e) {
        if (e instanceof Response) {
          const t = await e.text().catch(() => e.statusText);
          throw new Error(`${e.status}: ${t || e.statusText}`);
        }
        throw e;
      }
    },
    onSuccess: (r) => {
      toast.success(`নতুন ব্যালেন্স: ৳${r.balance}`);
      setOpen(false);
      setAmount("");
      setNote("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
      >
        <Plus className="h-3.5 w-3.5" /> ওয়ালেট সমন্বয়
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="number"
        placeholder="পরিমাণ (± টাকা)"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className="h-8 w-32 rounded-lg border border-border bg-background px-2 text-xs"
      />
      <input
        placeholder="নোট"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="h-8 w-40 rounded-lg border border-border bg-background px-2 text-xs"
      />
      <button
        disabled={m.isPending}
        onClick={() => m.mutate()}
        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
      >
        {m.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "প্রয়োগ"}
      </button>
      <button onClick={() => setOpen(false)} className="rounded-lg bg-muted px-2.5 py-1.5 text-[11px] text-foreground hover:bg-muted">বাতিল</button>
    </div>
  );
}
