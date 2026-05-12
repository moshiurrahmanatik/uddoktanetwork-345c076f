import { useEffect, useRef } from "react";
import { useAdsConfig, ensureAdsenseScript, type AdsConfig, type AdBanner } from "@/lib/use-ads-config";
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

function pickSlot(cfg: AdsConfig, placement: Placement): { slot: string; custom: string; banner: AdBanner } {
  switch (placement) {
    case "header": return { slot: cfg.slot_header, custom: cfg.custom_html_header, banner: cfg.banner_header };
    case "footer": return { slot: cfg.slot_footer, custom: cfg.custom_html_footer, banner: cfg.banner_footer };
    case "sidebar": return { slot: cfg.slot_sidebar, custom: "", banner: cfg.banner_sidebar };
    case "inline": return { slot: cfg.slot_inline, custom: "", banner: cfg.banner_inline };
  }
}

export function AdSlot({ placement, className }: AdSlotProps) {
  const cfg = useAdsConfig();
  const { isAdmin } = useProfile();
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!cfg?.enabled || cfg.test_mode || !cfg.adsense_client) return;
    const { slot, custom, banner } = pickSlot(cfg, placement);
    if ((custom && custom.trim()) || banner.image_url) return;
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
  if (cfg.hide_for_admin && isAdmin && !cfg.test_mode) return null;

  const { slot, custom, banner } = pickSlot(cfg, placement);

  // Test mode: render a clearly-marked placeholder so admins can verify layout
  // without serving real ads.
  if (cfg.test_mode) {
    const hasCustom = !!(custom && custom.trim());
    const hasBanner = !!banner.image_url;
    const hasSlot = !!(cfg.adsense_client && slot);
    return (
      <AdPreviewBox
        placement={placement}
        className={className}
        status={hasCustom ? "custom" : hasBanner ? "banner" : hasSlot ? "adsense" : "missing"}
        slot={slot}
        client={cfg.adsense_client}
        banner={banner}
      />
    );
  }

  if (custom && custom.trim()) {
    return (
      <div
        className={className ?? "my-3 w-full overflow-hidden rounded-lg border border-border/60 bg-muted/20"}
        data-ad-placement={placement}
        dangerouslySetInnerHTML={{ __html: custom }}
      />
    );
  }

  if (banner.image_url) {
    const img = (
      <img
        src={banner.image_url}
        alt={banner.alt || "বিজ্ঞাপন"}
        loading="lazy"
        className="block h-auto w-full object-cover"
      />
    );
    return (
      <div className={className ?? "my-3 w-full overflow-hidden rounded-lg border border-border/60 bg-muted/20"} data-ad-placement={placement}>
        {banner.link_url ? (
          <a href={banner.link_url} target="_blank" rel="noopener noreferrer sponsored">{img}</a>
        ) : img}
      </div>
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

function AdPreviewBox({
  placement,
  className,
  status,
  slot,
  client,
  banner,
}: {
  placement: Placement;
  className?: string;
  status: "custom" | "banner" | "adsense" | "missing";
  slot: string;
  client: string;
  banner: AdBanner;
}) {
  const labelMap: Record<Placement, string> = {
    header: "হেডার বিজ্ঞাপন",
    footer: "ফুটার বিজ্ঞাপন",
    sidebar: "সাইডবার বিজ্ঞাপন",
    inline: "ইন-পেজ বিজ্ঞাপন",
  };
  const tone =
    status === "missing"
      ? "border-destructive/40 bg-destructive/5 text-destructive"
      : "border-primary/40 bg-primary/5 text-primary";
  const statusText =
    status === "custom"
      ? "Custom HTML"
      : status === "banner"
      ? "ছবি / GIF বিজ্ঞাপন"
      : status === "adsense"
      ? `AdSense • ${client} / ${slot}`
      : "Slot ID / ছবি দেওয়া হয়নি";
  return (
    <div
      data-ad-placement={placement}
      data-ad-test
      className={
        className ??
        `my-3 w-full rounded-lg border-2 border-dashed p-3 text-center ${tone}`
      }
    >
      <div className="text-xs font-bold uppercase tracking-wide opacity-70">
        TEST MODE • {labelMap[placement]}
      </div>
      <div className="mt-1 text-[11px] opacity-80 break-all">{statusText}</div>
      {status === "banner" && banner.image_url && (
        <img src={banner.image_url} alt={banner.alt || ""} className="mx-auto mt-2 max-h-40 rounded" />
      )}
      <div className="mt-2 text-[10px] opacity-60">
        এটি শুধু এডমিন প্রিভিউ — সাধারণ ভিজিটর এই বক্স দেখবেন না।
      </div>
    </div>
  );
}

