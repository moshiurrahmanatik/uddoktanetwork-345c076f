import { useEffect, useState } from "react";
import { Download, Smartphone, Monitor, Apple, Chrome, Sparkles, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useBranding } from "@/lib/branding";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Platform = "android" | "ios" | "desktop" | "other";
const STORAGE_KEY = "udc.install.popup.v2"; // "shown" once

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  if (/windows|mac|linux|cros/.test(ua)) return "desktop";
  return "other";
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    // @ts-expect-error iOS legacy
    window.navigator.standalone === true
  );
}

export function InstallAppPopup() {
  const branding = useBranding();
  const [open, setOpen] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [platform, setPlatform] = useState<Platform>("other");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const plat = detectPlatform();
    setPlatform(plat);

    // Already installed → never show
    if (isStandalone()) return;
    // Already shown once → never show
    if (localStorage.getItem(STORAGE_KEY) === "1") return;
    // Don't show inside Lovable iframe preview
    try { if (window.self !== window.top) return; } catch { return; }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      openOnce();
    };
    const onInstalled = () => {
      localStorage.setItem(STORAGE_KEY, "1");
      setOpen(false);
      setDeferred(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    // Fallback: open after 4s even if no beforeinstallprompt (iOS / unsupported)
    const timer = window.setTimeout(() => {
      if (!isStandalone() && localStorage.getItem(STORAGE_KEY) !== "1") openOnce();
    }, 4000);

    function openOnce() {
      // Queue: don't overlap any other open dialog/popup — retry shortly
      const other = document.querySelector('[role="dialog"][data-state="open"]');
      if (other) {
        window.setTimeout(openOnce, 1500);
        return;
      }
      setOpen(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.clearTimeout(timer);
    };
  }, []);

  const markShown = () => {
    try { localStorage.setItem(STORAGE_KEY, "1"); } catch { /* ignore */ }
  };

  const handleClose = (v: boolean) => {
    if (!v) markShown();
    setOpen(v);
  };

  const handleInstall = async () => {
    if (deferred) {
      setInstalling(true);
      try {
        await deferred.prompt();
        await deferred.userChoice;
      } catch { /* ignore */ }
      setDeferred(null);
      markShown();
      setInstalling(false);
      setOpen(false);
    } else {
      setShowSteps(true);
    }
  };

  const PlatformIcon = platform === "ios" ? Apple : platform === "desktop" ? Monitor : Smartphone;
  const canAuto = !!deferred;

  const steps =
    platform === "ios"
      ? [
          "Safari ব্রাউজারে এই পেজটি খুলুন",
          "নিচের শেয়ার বাটনে (□↑) ট্যাপ করুন",
          "‘Add to Home Screen’ অপশনটি বেছে নিন",
          "‘Add’ চাপুন — অ্যাপ আইকন হোম স্ক্রিনে যোগ হবে",
        ]
      : platform === "android"
        ? [
            "ব্রাউজারের ⋮ মেনুতে ট্যাপ করুন",
            "‘Install app’ বা ‘Add to Home screen’ বেছে নিন",
            "‘Install’ নিশ্চিত করুন",
          ]
        : [
            "অ্যাড্রেস বারের ডান দিকে ইনস্টল আইকনে (⤓) ক্লিক করুন",
            "‘Install’ বাটনে ক্লিক করুন",
            "ডেস্কটপে অ্যাপ আইকন তৈরি হবে",
          ];

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md overflow-hidden p-0">
        <div className="relative bg-gradient-to-br from-primary via-primary/90 to-primary/70 px-6 py-6 text-primary-foreground">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/15 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
              <Download className="h-7 w-7" strokeWidth={2.5} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold backdrop-blur">
                <Sparkles className="h-3 w-3" /> নতুন
              </span>
              <h2 className="mt-1 text-lg font-bold">অ্যাপ হিসেবে ইনস্টল করুন</h2>
            </div>
          </div>
          <p className="relative mt-3 text-sm opacity-95">
            {branding.siteName} কে আপনার {platform === "desktop" ? "কম্পিউটারে" : "ফোনে"} অ্যাপ হিসেবে যোগ করুন — দ্রুত খুলবে, ফুল-স্ক্রিন চলবে।
          </p>
        </div>

        <div className="px-6 pb-6 pt-5">
          {!showSteps ? (
            <>
              <DialogHeader className="space-y-2 text-left">
                <DialogTitle className="sr-only">অ্যাপ ইনস্টল</DialogTitle>
                <DialogDescription className="sr-only">অ্যাপটি আপনার ডিভাইসে যোগ করুন</DialogDescription>
              </DialogHeader>
              <ul className="space-y-2">
                {[
                  "এক ক্লিকে ইনস্টল — কোনো ঝামেলা নেই",
                  "ব্রাউজার বার ছাড়া পূর্ণাঙ্গ অ্যাপ অভিজ্ঞতা",
                  "হোম স্ক্রিনে আইকন — দ্রুত অ্যাক্সেস",
                  "মোবাইল ও ডেস্কটপ — দুই জায়গাতেই কাজ করে",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2 text-xs text-muted-foreground sm:text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {t}
                  </li>
                ))}
              </ul>
              <DialogFooter className="mt-5 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="ghost" onClick={() => handleClose(false)}>পরে</Button>
                <Button onClick={handleInstall} disabled={installing} className="gap-2">
                  <PlatformIcon className="h-4 w-4" />
                  {installing ? "ইনস্টল হচ্ছে…" : canAuto ? "এখনই ইনস্টল" : "কীভাবে ইনস্টল করব?"}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <div className="mb-3 flex items-center gap-2 text-sm font-bold">
                <Chrome className="h-4 w-4 text-primary" /> ইনস্টল ধাপ ({platform === "ios" ? "iOS" : platform === "android" ? "Android" : "ডেস্কটপ"})
              </div>
              <ol className="space-y-2">
                {steps.map((s, i) => (
                  <li key={i} className="flex gap-3 rounded-lg border border-border/60 bg-muted/30 p-3 text-xs sm:text-sm">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {i + 1}
                    </span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
              <DialogFooter className="mt-5">
                <Button onClick={() => handleClose(false)} className="w-full">বুঝেছি</Button>
              </DialogFooter>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
