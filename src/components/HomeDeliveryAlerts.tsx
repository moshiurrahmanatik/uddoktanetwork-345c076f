import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Clock, CalendarClock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { deliveryAlert, bn, type Application } from "@/lib/applications";

export function HomeDeliveryAlerts() {
  const { user } = useAuth();
  const [apps, setApps] = useState<Application[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("applications")
        .select("expected_date,status")
        .eq("user_id", user.id)
        .neq("status", "delivered")
        .not("expected_date", "is", null);
      setApps((data ?? []) as Application[]);
    })();
  }, [user]);

  const counts = useMemo(() => {
    const c = { overdue: 0, today: 0, soon: 0 };
    for (const a of apps) {
      const lvl = deliveryAlert(a.expected_date, a.status);
      if (lvl === "overdue") c.overdue++;
      else if (lvl === "today") c.today++;
      else if (lvl === "soon") c.soon++;
    }
    return c;
  }, [apps]);

  if (!user) return null;
  const total = counts.overdue + counts.today + counts.soon;
  if (total === 0) return null;

  return (
    <div>
      <h2 className="mb-3 text-base font-bold sm:text-lg flex items-center gap-2">
        ডেলিভারি অ্যালার্ট
        <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
          {bn(total)}
        </span>
      </h2>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <AlertTile to="overdue" label="বিলম্বিত" count={counts.overdue} icon={<AlertTriangle className="h-4 w-4" />} tone="rose" />
        <AlertTile to="today" label="আজ ডেলিভারি" count={counts.today} icon={<Clock className="h-4 w-4" />} tone="amber" />
        <AlertTile to="soon" label="শীঘ্রই (৩ দিন)" count={counts.soon} icon={<CalendarClock className="h-4 w-4" />} tone="blue" />
      </div>
    </div>
  );
}

function AlertTile({ to, label, count, icon, tone }: {
  to: "overdue" | "today" | "soon";
  label: string; count: number; icon: React.ReactNode;
  tone: "rose" | "amber" | "blue";
}) {
  const map: Record<string, string> = {
    rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/15",
    amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/15",
    blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30 hover:bg-blue-500/15",
  };
  const dim = count === 0 ? "opacity-50 pointer-events-none" : "";
  return (
    <Link
      to="/applications"
      search={{ alert: to }}
      className={`flex flex-col items-start gap-1 rounded-2xl border p-3 transition-all ${map[tone]} ${dim}`}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold">{icon}{label}</div>
      <div className="font-mono text-2xl font-bold">{bn(count)}</div>
    </Link>
  );
}
