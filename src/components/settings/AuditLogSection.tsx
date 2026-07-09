import { useEffect, useState } from "react";
import { Loader2, History, Plus, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useStaffContext } from "@/hooks/use-staff-context";
import { fetchAuditLogs, type AuditLog } from "@/lib/staff";
import { supabase } from "@/integrations/supabase/client";

import { formatBnDateTime } from "@/lib/utils";
const ACTION_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  INSERT: Plus,
  UPDATE: Pencil,
  DELETE: Trash2,
};

const TABLE_LABEL: Record<string, string> = {
  ledger_entries: "খাতা",
  applications: "আবেদন",
  customers: "গ্রাহক",
};

export function AuditLogSection() {
  const { user } = useAuth();
  const { ownerId, loading: ctxLoading } = useStaffContext();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [actorNames, setActorNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (ctxLoading) return;
    const oid = ownerId || user?.id;
    if (!oid) return;
    setLoading(true);
    fetchAuditLogs(oid).then(async (l) => {
      setLogs(l);
      const ids = Array.from(new Set(l.map((x) => x.actor_id).filter(Boolean))) as string[];
      if (ids.length) {
        const { data } = await supabase.from("profiles").select("user_id, full_name, email").in("user_id", ids);
        const map: Record<string, string> = {};
        (data || []).forEach((p) => {
          map[p.user_id] = p.full_name || p.email || p.user_id.slice(0, 6);
        });
        setActorNames(map);
      }
      setLoading(false);
    });
  }, [user, ownerId, ctxLoading]);

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <History className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold">অডিট লগ</h2>
          <p className="text-xs text-muted-foreground">কে কখন কী এন্ট্রি/পরিবর্তন/ডিলিট করেছে</p>
        </div>
      </div>
      {loading ? (
        <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
      ) : logs.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
          এখনো কোনো লগ নেই
        </p>
      ) : (
        <ul className="space-y-2 max-h-[400px] overflow-y-auto">
          {logs.map((log) => {
            const Icon = ACTION_ICON[log.action] || History;
            const tone =
              log.action === "DELETE"
                ? "text-destructive bg-destructive/10"
                : log.action === "INSERT"
                ? "text-primary bg-primary/10"
                : "text-warning bg-warning/10";
            return (
              <li key={log.id} className="flex items-start gap-2 rounded-lg border border-border bg-background p-2.5 text-sm">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">
                    {TABLE_LABEL[log.table_name] || log.table_name}
                    {log.summary && <span className="text-muted-foreground"> · {log.summary}</span>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {actorNames[log.actor_id || ""] || "—"} ·{" "}
                    {formatBnDateTime(log.created_at)}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
