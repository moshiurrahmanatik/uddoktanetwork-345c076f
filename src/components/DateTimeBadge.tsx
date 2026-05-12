import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

const toBn = (s: string | number) =>
  String(s).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

const days = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
const months = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];

function format(d: Date) {
  const day = days[d.getDay()];
  const date = toBn(d.getDate());
  const month = months[d.getMonth()];
  const year = toBn(d.getFullYear());
  let h = d.getHours();
  const m = d.getMinutes();
  const s = d.getSeconds();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const time = `${toBn(String(h).padStart(2, "0"))}:${toBn(String(m).padStart(2, "0"))}:${toBn(String(s).padStart(2, "0"))} ${ampm}`;
  return { dateLine: `${day}, ${date} ${month} ${year}`, time };
}

export function DateTimeBadge({ className = "" }: { className?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const formatted = now ? format(now) : null;
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border border-border/60 bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur-md ${className}`}
      title={formatted ? `${formatted.dateLine} • ${formatted.time}` : undefined}
      suppressHydrationWarning
    >
      <Clock className="h-3.5 w-3.5 text-primary" strokeWidth={2.25} />
      <span className="font-medium text-foreground" suppressHydrationWarning>{formatted?.dateLine ?? "\u00a0"}</span>
      <span className="hidden text-muted-foreground sm:inline">•</span>
      <span className="hidden tabular-nums sm:inline" suppressHydrationWarning>{formatted?.time ?? "\u00a0"}</span>
    </div>
  );
}
