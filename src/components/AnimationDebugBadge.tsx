import { useEffect, useState } from "react";

/**
 * Floating debug badge that reports whether key animations are active.
 * Activate by adding ?debug=anim to the URL (e.g. /?debug=anim).
 * Useful for verifying spinner and marquee on desktop / reduced-motion systems.
 */
export function AnimationDebugBadge() {
  const [enabled, setEnabled] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [marquee, setMarquee] = useState<{ found: boolean; running: boolean; name: string; duration: string }>({
    found: false, running: false, name: "—", duration: "—",
  });
  const [spinner, setSpinner] = useState<{ found: boolean; running: boolean; name: string; duration: string }>({
    found: false, running: false, name: "—", duration: "—",
  });
  const [forceSpin, setForceSpin] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const on = params.get("debug") === "anim" || localStorage.getItem("debug:anim") === "1";
    setEnabled(on);
    if (params.get("debug") === "anim") localStorage.setItem("debug:anim", "1");
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      const m = document.querySelector(".animate-marquee") as HTMLElement | null;
      if (m) {
        const cs = getComputedStyle(m);
        setMarquee({
          found: true,
          running: cs.animationPlayState === "running" && parseFloat(cs.animationDuration) > 0.01 && cs.animationName !== "none",
          name: cs.animationName,
          duration: cs.animationDuration,
        });
      } else {
        setMarquee({ found: false, running: false, name: "—", duration: "—" });
      }
      const s = document.querySelector(".animate-spin") as HTMLElement | null;
      if (s) {
        const cs = getComputedStyle(s);
        setSpinner({
          found: true,
          running: cs.animationPlayState === "running" && parseFloat(cs.animationDuration) > 0.01 && cs.animationName !== "none",
          name: cs.animationName,
          duration: cs.animationDuration,
        });
      } else {
        setSpinner({ found: false, running: false, name: "—", duration: "—" });
      }
    };
    tick();
    const id = setInterval(tick, 600);
    return () => clearInterval(id);
  }, [enabled, forceSpin]);

  if (!enabled) return null;

  const Row = ({ label, found, running, name, duration }: { label: string; found: boolean; running: boolean; name: string; duration: string }) => (
    <div className="flex items-center justify-between gap-3 border-b border-border/40 py-1 last:border-0">
      <div className="flex items-center gap-2">
        <span className={`inline-block h-2 w-2 rounded-full ${!found ? "bg-muted-foreground" : running ? "bg-emerald-500 animate-pulse" : "bg-red-500"}`} />
        <span className="font-semibold">{label}</span>
      </div>
      <div className="text-right text-[10px] text-muted-foreground">
        {!found ? "DOM-এ নেই" : running ? "চলছে" : "থেমে আছে"}
        <div className="font-mono">{name} · {duration}</div>
      </div>
    </div>
  );

  return (
    <div className="fixed bottom-3 right-3 z-[200] w-72 rounded-xl border border-border bg-card/95 p-3 text-xs shadow-elegant backdrop-blur">
      <div className="mb-2 flex items-center justify-between">
        <div className="font-bold">এনিমেশন ডিবাগ</div>
        <button
          onClick={() => { localStorage.removeItem("debug:anim"); setEnabled(false); }}
          className="rounded border border-border px-1.5 py-0.5 text-[10px] hover:bg-muted"
        >বন্ধ</button>
      </div>
      <Row label="স্পিনার (.animate-spin)" {...spinner} />
      <Row label="মারকি (.animate-marquee)" {...marquee} />
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/40 pt-2">
        <span>Reduced Motion (OS):</span>
        <span className={reducedMotion ? "font-semibold text-amber-500" : "text-emerald-500"}>{reducedMotion ? "চালু" : "বন্ধ"}</span>
      </div>
      <button
        onClick={() => setForceSpin((v) => !v)}
        className="mt-2 w-full rounded-lg border border-border bg-muted/40 px-2 py-1 text-[11px] hover:bg-muted"
      >
        {forceSpin ? "টেস্ট স্পিনার লুকান" : "টেস্ট স্পিনার দেখান"}
      </button>
      {forceSpin && (
        <div className="mt-2 flex items-center justify-center rounded-lg border border-dashed border-border p-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" style={{ animationDuration: "0.8s" }} />
        </div>
      )}
      <p className="mt-2 text-[10px] text-muted-foreground">URL থেকে <code>?debug=anim</code> মুছলে আবার বন্ধ হবে।</p>
    </div>
  );
}
