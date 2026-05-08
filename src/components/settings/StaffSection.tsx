import { useEffect, useState } from "react";
import { Loader2, UserPlus, Trash2, Search, Users, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useStaffContext } from "@/hooks/use-staff-context";
import {
  listStaff,
  findUserForStaff,
  addStaff,
  updateStaffPermissions,
  removeStaff,
  type StaffRow,
} from "@/lib/staff";
import { toast } from "sonner";

export function StaffSection() {
  const { user } = useAuth();
  const { isOwner, loading: ctxLoading } = useStaffContext();
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Array<{ user_id: string; email: string | null; full_name: string | null; phone: string | null }>>([]);

  const refresh = async () => {
    if (!user) return;
    setLoading(true);
    setStaff(await listStaff(user.id));
    setLoading(false);
  };

  useEffect(() => {
    if (user && isOwner) refresh();
    else setLoading(false);
  }, [user, isOwner]);

  if (ctxLoading) return null;
  if (!isOwner) return null;

  const search = async () => {
    if (!q.trim()) return;
    setSearching(true);
    try {
      const r = await findUserForStaff(q);
      setResults(r);
      if (!r.length) toast.info("কোনো ইউজার পাওয়া যায়নি — তাকে আগে সাইনআপ করতে বলুন");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSearching(false);
    }
  };

  const add = async (uid: string) => {
    try {
      await addStaff(user!.id, uid);
      toast.success("সহকারী যুক্ত হয়েছে");
      setQ("");
      setResults([]);
      refresh();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Users className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold">কর্মচারী ব্যবস্থাপনা</h2>
          <p className="text-xs text-muted-foreground">সহকারী যুক্ত করুন — তারা আপনার সব ডেটা দেখতে ও যোগ করতে পারবে</p>
        </div>
      </div>

      {/* Add form */}
      <div className="mb-4 rounded-xl border border-border bg-background p-3">
        <label className="text-xs font-medium text-muted-foreground">ইমেইল বা ফোন দিয়ে সহকারী খুঁজুন (তিনি আগে সাইনআপ করা থাকতে হবে)</label>
        <div className="mt-1 flex gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && search()}
            placeholder="user@example.com বা 01XXXXXXXXX"
            className="h-10 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
          />
          <button
            onClick={search}
            disabled={searching || !q.trim()}
            className="inline-flex h-10 items-center gap-1 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            খুঁজুন
          </button>
        </div>
        {results.length > 0 && (
          <ul className="mt-2 space-y-1">
            {results.map((r) => (
              <li key={r.user_id} className="flex items-center justify-between rounded-lg border border-border p-2 text-sm">
                <div>
                  <div className="font-medium">{r.full_name || r.email || r.phone}</div>
                  <div className="text-xs text-muted-foreground">{r.email} {r.phone && `· ${r.phone}`}</div>
                </div>
                <button
                  onClick={() => add(r.user_id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground"
                >
                  <UserPlus className="h-3 w-3" /> যুক্ত
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
      ) : staff.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
          কোনো সহকারী যুক্ত নেই
        </p>
      ) : (
        <ul className="space-y-2">
          {staff.map((s) => (
            <StaffCard key={s.id} row={s} onChange={refresh} />
          ))}
        </ul>
      )}
    </section>
  );
}

function StaffCard({ row, onChange }: { row: StaffRow; onChange: () => void }) {
  const [busy, setBusy] = useState(false);

  const toggle = async (key: "can_delete" | "can_edit_payments") => {
    setBusy(true);
    try {
      await updateStaffPermissions(row.id, { [key]: !row[key] } as any);
      onChange();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm(`${row.full_name || row.email} কে সরাবেন?`)) return;
    setBusy(true);
    try {
      await removeStaff(row.id);
      toast.success("সরানো হয়েছে");
      onChange();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="rounded-xl border border-border bg-background p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="font-semibold truncate">{row.full_name || row.email || "সহকারী"}</div>
            <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
              <ShieldCheck className="inline h-2.5 w-2.5" /> সহকারী
            </span>
          </div>
          <div className="text-xs text-muted-foreground truncate">{row.email} {row.phone && `· ${row.phone}`}</div>
        </div>
        <button
          onClick={remove}
          disabled={busy}
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-1.5 text-destructive hover:bg-destructive/20 disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <PermToggle label="টাকা/এন্ট্রি ডিলিট" checked={row.can_delete} onChange={() => toggle("can_delete")} disabled={busy} />
        <PermToggle label="পেমেন্ট এডিট" checked={row.can_edit_payments} onChange={() => toggle("can_edit_payments")} disabled={busy} />
      </div>
    </li>
  );
}

function PermToggle({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onChange}
      disabled={disabled}
      className={`flex items-center justify-between rounded-lg border px-2 py-1.5 text-xs transition-colors disabled:opacity-50 ${
        checked ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-muted-foreground"
      }`}
    >
      <span>{label}</span>
      <span className={`h-3.5 w-7 rounded-full ${checked ? "bg-primary" : "bg-muted"} relative`}>
        <span className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white transition-all ${checked ? "left-3.5" : "left-0.5"}`} />
      </span>
    </button>
  );
}
