import { useEffect, useState } from "react";
import { Download, Smartphone, Monitor, Apple, Chrome, X, CheckCircle2, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useBranding } from "@/lib/branding";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Platform = "android" | "ios" | "desktop" | "other";

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  if (/windows|mac|linux/.test(ua)) return "desktop";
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

export function useInstallApp() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState<Platform>("other");

  useEffect(() => {
    setPlatform(detectPlatform());
    setInstalled(isStandalone());
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
    if (!deferred) return "unavailable";
    await deferred.prompt();
    const choice = await deferred.userChoice;
    setDeferred(null);
    return choice.outcome;
  }

  return { canPrompt: !!deferred, installed, platform, promptInstall };
}

export function InstallAppCard() {
  const branding = useBranding();
  const { canPrompt, installed, platform, promptInstall } = useInstallApp();
  const [showHelp, setShowHelp] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(localStorage.getItem("udc.install.dismissed") === "1");
  }, []);

  if (installed || dismissed) return null;

  const handleInstall = async () => {
    const result = await promptInstall();
    if (result === "unavailable") setShowHelp(true);
  };

  const close = () => {
    localStorage.setItem("udc.install.dismissed", "1");
    setDismissed(true);
  };

  const PlatformIcon = platform === "ios" ? Apple : platform === "desktop" ? Monitor : Smartphone;

  return (
    <>
      <div className="relative my-6 overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-background p-5 shadow-card">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
        <button
          onClick={close}
          aria-label="বন্ধ করুন"
          className="absolute right-2 top-2 rounded-full p-1.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/70 shadow-lg shadow-primary/30">
            <Download className="h-7 w-7 text-primary-foreground" strokeWidth={2.5} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold sm:text-lg">অ্যাপ হিসেবে ইনস্টল করুন</h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                <Sparkles className="h-3 w-3" /> নতুন
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              {branding.siteName} কে হোম স্ক্রিনে যোগ করুন — দ্রুত খুলবে, ফুল-স্ক্রিন চলবে, ব্রাউজার বার থাকবে না।
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-primary" /> দ্রুত লোড</span>
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-primary" /> অ্যাপ আইকন</span>
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-primary" /> ফুল-স্ক্রিন</span>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button onClick={handleInstall} className="gap-2">
              <PlatformIcon className="h-4 w-4" />
              {canPrompt ? "ইনস্টল করুন" : "কীভাবে?"}
            </Button>
            {!canPrompt && (
              <Button variant="outline" onClick={() => setShowHelp(true)} className="hidden sm:inline-flex">
                নির্দেশিকা
              </Button>
            )}
          </div>
        </div>
      </div>

      <InstallHelpDialog open={showHelp} onOpenChange={setShowHelp} platform={platform} siteName={branding.siteName} />
    </>
  );
}

export function InstallAppButton({ className = "" }: { className?: string }) {
  const { canPrompt, installed, platform, promptInstall } = useInstallApp();
  const [showHelp, setShowHelp] = useState(false);
  const branding = useBranding();
  if (installed) return null;

  const handle = async () => {
    const r = await promptInstall();
    if (r === "unavailable") setShowHelp(true);
  };

  return (
    <>
      <Button onClick={handle} className={`gap-2 ${className}`}>
        <Download className="h-4 w-4" /> অ্যাপ ডাউনলোড
      </Button>
      <InstallHelpDialog open={showHelp} onOpenChange={setShowHelp} platform={platform} siteName={branding.siteName} />
    </>
  );
}

function InstallHelpDialog({
  open,
  onOpenChange,
  platform,
  siteName,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  platform: Platform;
  siteName: string;
}) {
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
            "Chrome ব্রাউজারে এই পেজটি খুলুন",
            "ব্রাউজারের ⋮ মেনুতে ট্যাপ করুন",
            "‘Install app’ বা ‘Add to Home screen’ বেছে নিন",
            "‘Install’ নিশ্চিত করুন",
          ]
        : [
            "Chrome / Edge ব্রাউজারে এই পেজটি খুলুন",
            "অ্যাড্রেস বারের ডান দিকে ইনস্টল আইকনে (⤓) ক্লিক করুন",
            "‘Install’ বাটনে ক্লিক করুন",
            "ডেস্কটপে অ্যাপ আইকন তৈরি হবে",
          ];

  const Icon = platform === "ios" ? Apple : platform === "desktop" ? Chrome : Smartphone;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15">
            <Icon className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle>ইনস্টল নির্দেশিকা</DialogTitle>
          <DialogDescription>
            {siteName} কে অ্যাপ হিসেবে যোগ করতে নিচের ধাপগুলো অনুসরণ করুন।
          </DialogDescription>
        </DialogHeader>
        <ol className="space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3 rounded-lg border border-border/60 bg-muted/30 p-3 text-sm">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {i + 1}
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-muted-foreground">
          ইনস্টলের পর আপনার ফোন/ডেস্কটপ থেকেই সরাসরি অ্যাপ আইকনে ক্লিক করে চালু করতে পারবেন।
        </p>
      </DialogContent>
    </Dialog>
  );
}
