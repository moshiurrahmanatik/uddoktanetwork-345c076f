import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { chargeDailyFee, getMyWallet, type Wallet } from "@/lib/wallet";

const charged = new Set<string>();
const notified = new Set<string>();

const TRIAL_DAYS = 7;

export function useWallet() {
  const { user } = useAuth();
  const { isAdmin } = useProfile();
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [loading, setLoading] = useState(true);
  const [chargedToday, setChargedToday] = useState(false);

  // Trial: first 7 days from account creation → no charge, no lock
  const createdAt = user?.created_at ? new Date(user.created_at).getTime() : 0;
  const trialEndsAt = createdAt ? createdAt + TRIAL_DAYS * 86400_000 : 0;
  const trialActive = !!createdAt && Date.now() < trialEndsAt;
  const trialDaysLeft = trialActive
    ? Math.max(0, Math.ceil((trialEndsAt - Date.now()) / 86400_000))
    : 0;

  const refresh = useCallback(async () => {
    if (!user) { setWallet(null); setLoading(false); return; }
    setLoading(true);
    const w = await getMyWallet(user.id);
    setWallet(w);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!user) { setWallet(null); setLoading(false); return; }
      // Charge daily fee once per session (skipped during trial)
      let didCharge = false;
      if (!isAdmin && !trialActive && !charged.has(user.id)) {
        charged.add(user.id);
        const res = await chargeDailyFee();
        if (mounted && res?.charged) {
          setChargedToday(true);
          didCharge = true;
        }
      }
      const w = await getMyWallet(user.id);
      if (mounted) {
        setWallet(w);
        setLoading(false);
        if (!isAdmin && w) {
          if (didCharge) {
            toast.success(
              `আজকের দৈনিক ফি ৳২ কাটা হয়েছে • নতুন ব্যালেন্স: ৳${w.balance.toFixed(2)}`,
              {
                id: "wallet-charged",
                duration: 6000,
                description: "প্রতিদিন অ্যাপ ব্যবহার চালিয়ে যেতে ৳২ করে কাটে।",
                action: { label: "রিচার্জ", onClick: () => { window.location.href = "/recharge"; } },
              }
            );
          }
          if (!notified.has(user.id)) {
            notified.add(user.id);
            if (trialActive) {
              toast.info(`ফ্রি ট্রায়াল চালু — আর ${trialDaysLeft} দিন বাকি`, {
                id: "wallet-trial",
                duration: 6000,
                description: "৭ দিনের ট্রায়ালের পর দৈনিক ৳২ কাটা শুরু হবে।",
              });
            } else if (w.balance <= 0) {
              toast.error(`ব্যালেন্স শূন্য (৳${w.balance.toFixed(2)})`, {
                id: "wallet-balance",
                duration: 8000,
                description: "অ্যাপ ব্যবহার চালিয়ে যেতে এখনই রিচার্জ করুন।",
                action: { label: "রিচার্জ করুন", onClick: () => { window.location.href = "/recharge"; } },
              });
            } else if (w.balance < 10) {
              const days = Math.floor(w.balance / 2);
              toast.warning(`কম ব্যালেন্স: ৳${w.balance.toFixed(2)} (≈${days} দিন বাকি)`, {
                id: "wallet-balance",
                duration: 6000,
                description: "শীঘ্রই রিচার্জ করুন যাতে সেবা বন্ধ না হয়।",
                action: { label: "রিচার্জ", onClick: () => { window.location.href = "/recharge"; } },
              });
            }
          }
        }
      }
    })();
    return () => { mounted = false; };
  }, [user, isAdmin, trialActive, trialDaysLeft]);

  const balance = isAdmin ? Infinity : (wallet?.balance ?? 0);
  return {
    wallet,
    balance,
    loading,
    isAdmin,
    chargedToday,
    trialActive,
    trialDaysLeft,
    // During trial, never treat as insufficient — website stays unlocked
    insufficient: !isAdmin && !trialActive && wallet !== null && balance < 2,
    lowBalance: !isAdmin && !trialActive && wallet !== null && balance < 10,
    refresh,
  };
}
