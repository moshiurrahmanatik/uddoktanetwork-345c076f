import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight, Home } from "lucide-react";

const LABELS: Record<string, string> = {
  "": "হোম",
  dashboard: "ড্যাশবোর্ড",
  customers: "গ্রাহক",
  customer: "গ্রাহক",
  birth: "জন্ম নিবন্ধন",
  "birth-ocr": "জন্ম OCR",
  voters: "ভোটার তালিকা",
  tax: "ট্যাক্স",
  reports: "রিপোর্ট",
  vgf: "ভি.জি.এফ",
  upload: "আপলোড",
  settings: "সেটিংস",
  help: "সহায়তা",
  admin: "এডমিন",
  citizen: "নাগরিক প্রোফাইল",
  apply: "আবেদন",
  applications: "আবেদনসমূহ",
  ledger: "হিসাব",
  recharge: "রিচার্জ",
  feedback: "ফিডব্যাক",
};

function label(seg: string) {
  if (LABELS[seg]) return LABELS[seg];
  // dynamic param like NIDs / UUIDs — show short version
  if (/^\d{8,}$/.test(seg)) return seg;
  if (/^[0-9a-f-]{20,}$/i.test(seg)) return seg.slice(0, 8) + "…";
  try { return decodeURIComponent(seg); } catch { return seg; }
}

export function Breadcrumbs() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  if (!path || path === "/") return null;

  const parts = path.split("/").filter(Boolean);
  const crumbs = parts.map((seg, i) => ({
    href: "/" + parts.slice(0, i + 1).join("/"),
    label: label(seg),
    last: i === parts.length - 1,
  }));

  return (
    <nav aria-label="breadcrumb" className="mx-auto w-full max-w-5xl px-4 pt-3 text-xs text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1">
        <li>
          <Link to="/" className="inline-flex items-center gap-1 hover:text-foreground">
            <Home className="h-3 w-3" /> হোম
          </Link>
        </li>
        {crumbs.map((c) => (
          <li key={c.href} className="inline-flex items-center gap-1">
            <ChevronRight className="h-3 w-3 opacity-60" />
            {c.last ? (
              <span className="font-medium text-foreground">{c.label}</span>
            ) : (
              <Link to={c.href as any} className="hover:text-foreground">{c.label}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
