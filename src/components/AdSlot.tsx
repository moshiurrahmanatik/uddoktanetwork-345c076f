import { useEffect, useRef } from "react";
import { useAdsConfig, ensureAdsenseScript, type AdsConfig } from "@/lib/use-ads-config";
import { useProfile } from "@/hooks/use-profile";

type Placement = "header" | "footer" | "sidebar" | "inline";

interface AdSlotProps {
  placement: Placement;
  className?: string;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

function pickSlot(cfg: AdsConfig, placement: Placement) {
  switch (placement) {
    case "header": return { slot: cfg.slot_header, custom: cfg.custom_html_header };
    case "footer": return { slot: cfg.slot_footer, custom: cfg.custom_html_footer };
    case "sidebar": return { slot: cfg.slot_sidebar, custom: "" };
    case "inline": return { slot: cfg.slot_inline, custom: "" };
  }
}

export function AdSlot({ placement, className }: AdSlotProps) {
  const cfg = useAdsConfig();
  const { isAdmin } = useProfile();
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!cfg?.enabled || !cfg.adsense_client) return;
    const { slot } = pickSlot(cfg, placement);
    if (!slot || pushedRef.current) return;
    ensureAdsenseScript(cfg.adsense_client);
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushedRef.current = true;
    } catch {
      // ignore — script not ready yet, will retry next mount
    }
  }, [cfg, placement]);

  if (!cfg?.enabled) return null;
  if (cfg.hide_for_admin && isAdmin) return null;

  const { slot, custom } = pickSlot(cfg, placement);

  if (custom && custom.trim()) {
    return (
      <div
        className={className ?? "my-3 w-full overflow-hidden rounded-lg border border-border/60 bg-muted/20"}
        data-ad-placement={placement}
        dangerouslySetInnerHTML={{ __html: custom }}
      />
    );
  }

  if (!cfg.adsense_client || !slot) return null;

  return (
    <div className={className ?? "my-3 w-full overflow-hidden rounded-lg"} data-ad-placement={placement}>
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={cfg.adsense_client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
