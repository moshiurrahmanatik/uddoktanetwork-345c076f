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
}[] = [
  { k: "applications", label: "আবেদন ট্র্যাকিং", icon: ClipboardList, table: "applications" },
  { k: "ledger", label: "দৈনিক হিসাব", icon: Wallet, table: "ledger_entries" },
  { k: "customers", label: "গ্রাহক CRM", icon: UserSquare2, table: "customers" },
  { k: "birth", label: "জন্ম নিবন্ধন", icon: BabyIcon, table: "birth_records" },
  { k: "voters", label: "ভোটার তালিকা", icon: Users, table: "voter_records" },
  { k: "tax", label: "ট্যাক্স / কর", icon: Receipt, table: "tax_records" },
  { k: "vgf_programs", label: "ভিজিএফ প্রোগ্রাম", icon: HandHeart, table: "vgf_programs" },
  { k: "vgf_beneficiaries", label: "ভিজিএফ উপকারভোগী", icon: HandHeart, table: "vgf_beneficiaries" },
  { k: "lists", label: "কাস্টম তালিকা", icon: Layers, table: "custom_lists" },
  { k: "list_members", label: "তালিকা সদস্য", icon: Layers, table: "custom_list_members" },
  { k: "nid", label: "NID স্ক্যান", icon: ScanLine, table: "nid_scans" },
  { k: "uploads", label: "আপলোড", icon: FileText, table: "uploads" },
  { k: "wallet", label: "ওয়ালেট", icon: Wallet, table: "user_wallets" },
  { k: "wallet_tx", label: "ওয়ালেট লেনদেন", icon: Wallet, table: "wallet_transactions" },
  { k: "recharge", label: "রিচার্জ অনুরোধ", icon: Wallet, table: "recharge_requests" },
  { k: "audit", label: "অডিট লগ", icon: Database, table: "audit_logs" },
];

export function UserWorkspace({ userId, label }: { userId: string; label?: string }) {
  const [tab, setTab] = useState<TabKey>("applications");
  const active = TABS.find((t) => t.k === tab)!;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-0 overflow-hidden">
      <div className="border-b border-slate-800 bg-slate-950/60 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">ইউজার ওয়ার্কস্পেস</h2>
            <p className="text-[11px] text-slate-400">
              {label ? <>"{label}" এর </> : "নির্বাচিত ইউজারের "} সকল ডেটা — দেখুন, যোগ করুন, এডিট ও মুছুন
            </p>
          </div>
          <WalletAdjust userId={userId} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr]">
        {/* Sidebar */}
        <nav className="border-r border-slate-800 bg-slate-950/40 p-2 md:max-h-[70vh] md:overflow-y-auto">
          <div className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
            {TABS.map(({ k, label, icon: Icon }) => {
              const isActive = k === tab;
              return (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs whitespace-nowrap md:w-full md:justify-start ${
                    isActive
                      ? "bg-amber-500/20 text-amber-300 font-semibold"
                      : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Content */}
        <div className="p-4 md:max-h-[70vh] md:overflow-y-auto">
          <FeatureBrowser
            key={active.k + userId}
            filterUserId={userId}
            table={active.table}
            fallbackTitle={active.label}
          />
        </div>
      </div>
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
        className="h-8 w-32 rounded-lg border border-slate-700 bg-slate-950 px-2 text-xs"
      />
      <input
        placeholder="নোট"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="h-8 w-40 rounded-lg border border-slate-700 bg-slate-950 px-2 text-xs"
      />
      <button
        disabled={m.isPending}
        onClick={() => m.mutate()}
        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
      >
        {m.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "প্রয়োগ"}
      </button>
      <button onClick={() => setOpen(false)} className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700">বাতিল</button>
    </div>
  );
}
