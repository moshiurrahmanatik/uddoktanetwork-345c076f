import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import appCss from "../styles.css?url";
import { AppLayout } from "@/components/AppLayout";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/hooks/use-theme";

if (typeof window !== "undefined") {
  (async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    const w = window as unknown as { __serverFnAuthPatched?: boolean };
    if (w.__serverFnAuthPatched) return;
    w.__serverFnAuthPatched = true;
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      try {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.toString()
              : (input as Request).url;
        if (url && url.includes("/_serverFn/")) {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          if (token) {
            const headers = new Headers(
              init?.headers ?? (input instanceof Request ? input.headers : undefined),
            );
            if (!headers.has("authorization")) {
              headers.set("authorization", `Bearer ${token}`);
            }
            return originalFetch(input, { ...init, headers });
          }
        }
      } catch {
        // fall through
      }
      return originalFetch(input, init);
    };
  })();
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-primary">404</h1>
        <h2 className="mt-4 text-xl font-semibold">পেজ পাওয়া যায়নি</h2>
        <p className="mt-2 text-sm text-muted-foreground">আপনি যে পেজটি খুঁজছেন তা নেই।</p>
        <Link to="/" className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
          হোম পেজে যান
        </Link>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "উদ্যোক্তা নেটওয়ার্ক — Uddokta Network" },
      { name: "description", content: "উদ্যোক্তা নেটওয়ার্ক — ইউনিয়ন পরিষদ ডিজিটাল সেন্টার (UDC), পৌরসভা/উপজেলা/সিটি কর্পোরেশনের নাগরিক সেবা কেন্দ্র, কম্পিউটার দোকান ও ফ্রিল্যান্সারদের হিসাব, জন্ম নিবন্ধন, ভোটার তালিকা ও ভিজিএফ কর্মসূচি ইত্যাদি ব্যবস্থাপনার প্ল্যাটফর্ম।" },
      { name: "keywords", content: "উদ্যোক্তা, UDC, ইউনিয়ন ডিজিটাল সেন্টার, পৌরসভা, উপজেলা, সিটি কর্পোরেশন, নাগরিক সেবা, জন্ম নিবন্ধন, ভোটার তালিকা, NID OCR, ভি.জি.এফ, কম্পিউটার দোকান, POS, বাংলা" },
      { property: "og:title", content: "উদ্যোক্তা নেটওয়ার্ক — Uddokta Network" },
      { property: "og:description", content: "উদ্যোক্তা নেটওয়ার্ক — ইউনিয়ন পরিষদ ডিজিটাল সেন্টার (UDC), পৌরসভা/উপজেলা/সিটি কর্পোরেশনের নাগরিক সেবা কেন্দ্র, কম্পিউটার দোকান ও ফ্রিল্যান্সারদের হিসাব, জন্ম নিবন্ধন, ভোটার তালিকা ও ভিজিএফ কর্মসূচি ইত্যাদি ব্যবস্থাপনার প্ল্যাটফর্ম।" },
      { name: "twitter:description", content: "উদ্যোক্তা নেটওয়ার্ক — ইউনিয়ন পরিষদ ডিজিটাল সেন্টার (UDC), পৌরসভা/উপজেলা/সিটি কর্পোরেশনের নাগরিক সেবা কেন্দ্র, কম্পিউটার দোকান ও ফ্রিল্যান্সারদের হিসাব, জন্ম নিবন্ধন, ভোটার তালিকা ও ভিজিএফ কর্মসূচি ইত্যাদি ব্যবস্থাপনার প্ল্যাটফর্ম।" },
      { property: "og:image", content: "https://uddoktanetwork.com/og-landing.jpg" },
      { name: "twitter:image", content: "https://uddoktanetwork.com/og-landing.jpg" },
      { property: "og:url", content: "https://uddoktanetwork.com" },
      { property: "og:site_name", content: "উদ্যোক্তা নেটওয়ার্ক" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "preconnect", href: "https://banglawebfonts.pages.dev", crossOrigin: "anonymous" },
      { rel: "dns-prefetch", href: "https://banglawebfonts.pages.dev" },
      { rel: "stylesheet", href: appCss },
      { rel: "stylesheet", href: "https://banglawebfonts.pages.dev/css/bornomala.css" },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/icon-192.png" },
      { rel: "manifest", href: "/manifest.json" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootComponent() {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, gcTime: 5 * 60_000, refetchOnWindowFocus: false, refetchOnReconnect: false, retry: 1 } },
  }));

  useEffect(() => {
    const root = document.documentElement;
    const setViewportVars = () => {
      const viewport = window.visualViewport;
      root.style.setProperty("--visual-viewport-top", `${viewport?.offsetTop ?? 0}px`);
      root.style.setProperty("--visual-viewport-left", `${viewport?.offsetLeft ?? 0}px`);
      root.style.setProperty("--visual-viewport-width", `${viewport?.width ?? window.innerWidth}px`);
      root.style.setProperty("--visual-viewport-height", `${viewport?.height ?? window.innerHeight}px`);
    };

    setViewportVars();
    window.addEventListener("resize", setViewportVars, { passive: true });
    window.addEventListener("scroll", setViewportVars, { passive: true });
    window.visualViewport?.addEventListener("resize", setViewportVars, { passive: true });
    window.visualViewport?.addEventListener("scroll", setViewportVars, { passive: true });

    return () => {
      window.removeEventListener("resize", setViewportVars);
      window.removeEventListener("scroll", setViewportVars);
      window.visualViewport?.removeEventListener("resize", setViewportVars);
      window.visualViewport?.removeEventListener("scroll", setViewportVars);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AppLayout />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}if(t==='dark')document.documentElement.classList.add('dark');}catch(e){}`,
          }}
        />
      </head>
      <body>
        {children}
        <Toaster position="top-center" richColors />
        <Scripts />
      </body>
    </html>
  );
}
