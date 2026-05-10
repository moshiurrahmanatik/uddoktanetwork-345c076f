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
      if (!isAdmin && !charged.has(user.id)) {
        charged.add(user.id);
        const res = await chargeDailyFee();
        if (mounted && res?.charged) setChargedToday(true);
      }
      const w = await getMyWallet(user.id);
      if (mounted) {
        setWallet(w);
        setLoading(false);
        if (!isAdmin && w && !notified.has(user.id)) {
          notified.add(user.id);
          if (w.balance < 2) {
            toast.error(`ব্যালেন্স শেষ (৳${w.balance.toFixed(2)}) — রিচার্জ করুন`, { duration: 6000 });
          } else if (w.balance < 10) {
            toast.warning(`কম ব্যালেন্স: ৳${w.balance.toFixed(2)} — শীঘ্রই রিচার্জ করুন`, { duration: 5000 });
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
    insufficient: !isAdmin && balance < 2,
    lowBalance: !isAdmin && balance < 10,
    refresh,
  };
}
