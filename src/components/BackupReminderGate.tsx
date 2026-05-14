import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";

const KEY = (uid: string) => `lastBackupDate:${uid}`;
const NOTIF_KEY = (uid: string) => `lastBackupNotifDate:${uid}`;

export const markBackupDone = (uid: string) => {
  try { localStorage.setItem(KEY(uid), new Date().toISOString().slice(0, 10)); } catch {}
};

/**
 * Daily backup reminder — instead of blocking the app, it inserts a
 * notification once per day into the bell icon if today's backup hasn't
 * been taken yet. Renders children unchanged.
 */
export function BackupReminderGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { isAdmin } = useProfile();

  useEffect(() => {
    if (!user || isAdmin) return;
    const today = new Date().toISOString().slice(0, 10);
    let lastBackup: string | null = null;
    let lastNotif: string | null = null;
    try {
      lastBackup = localStorage.getItem(KEY(user.id));
      lastNotif = localStorage.getItem(NOTIF_KEY(user.id));
    } catch {}
    if (lastBackup === today) return; // already backed up today
    if (lastNotif === today) return; // already notified today

    (async () => {
      try {
        await supabase.from("notifications").insert({
          user_id: user.id,
          title: "আজকের ব্যাকআপ নেওয়া হয়নি",
          body: "ডেটা সুরক্ষিত রাখতে আজকের ব্যাকআপ ডাউনলোড করুন।",
          type: "warning",
          link: "/backup",
        });
        try { localStorage.setItem(NOTIF_KEY(user.id), today); } catch {}
      } catch {}
    })();
  }, [user, isAdmin]);

  return <>{children}</>;
}
