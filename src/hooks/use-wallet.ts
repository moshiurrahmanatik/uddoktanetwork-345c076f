import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { chargeDailyFee, getMyWallet, type Wallet } from "@/lib/wallet";

const charged = new Set<string>();
const notified = new Set<string>();

export function useWallet() {
  const { user } = useAuth();
  const { isAdmin } = useProfile();
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [loading, setLoading] = useState(true);
  const [chargedToday, setChargedToday] = useState(false);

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
      // Charge daily fee once per session
      let didCharge = false;
      if (!isAdmin && !charged.has(user.id)) {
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
          // Charge deducted notification — once per session per day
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
          // Low / empty balance alerts — once per session, only when truly low
          if (!notified.has(user.id)) {
            notified.add(user.id);
            if (w.balance <= 0) {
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
  }, [user, isAdmin]);

  const balance = isAdmin ? Infinity : (wallet?.balance ?? 0);
  return {
    wallet,
    balance,
    loading,
    isAdmin,
    chargedToday,
    // Only treat as insufficient when we actually have a wallet record loaded — avoids
    // momentary "balance = 0" while wallet is still being fetched.
    insufficient: !isAdmin && wallet !== null && balance < 2,
    lowBalance: !isAdmin && wallet !== null && balance < 10,
    refresh,
  };
}
