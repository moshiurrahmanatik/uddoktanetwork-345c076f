import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import appCss from "../styles.css?url";
import { AppLayout } from "@/components/AppLayout";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/hooks/use-theme";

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
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "ইউডিসি ব্যবস্থাপনা — UDC Management" },
      { name: "description", content: "ইউডিসি ব্যবস্থাপনা (UDC Management) — জন্ম নিবন্ধন, ভোটার তালিকা, NID OCR ও ভিজিএফ কর্মসূচি পরিচালনার ইউনিয়ন ডিজিটাল কেন্দ্র সিস্টেম।" },
      { name: "theme-color", content: "#16a34a" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "ইউডিসি" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { property: "og:title", content: "ইউডিসি ব্যবস্থাপনা — UDC Management" },
      { name: "twitter:title", content: "ইউডিসি ব্যবস্থাপনা — UDC Management" },
      { property: "og:description", content: "ইউডিসি ব্যবস্থাপনা (UDC Management) — জন্ম নিবন্ধন, ভোটার তালিকা, NID OCR ও ভিজিএফ কর্মসূচি পরিচালনার ইউনিয়ন ডিজিটাল কেন্দ্র সিস্টেম।" },
      { name: "twitter:description", content: "ইউডিসি ব্যবস্থাপনা (UDC Management) — জন্ম নিবন্ধন, ভোটার তালিকা, NID OCR ও ভিজিএফ কর্মসূচি পরিচালনার ইউনিয়ন ডিজিটাল কেন্দ্র সিস্টেম।" },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/4f1dcf72-db86-4711-8108-64ca05415fe8" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/4f1dcf72-db86-4711-8108-64ca05415fe8" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "stylesheet", href: "https://banglawebfonts.pages.dev/css/bornomala.css" },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/icon-192.png" },
      { rel: "manifest", href: "/manifest.json" },
    ],
  }),
  shellComponent: RootShell,
  component: () => (
    <ThemeProvider>
      <AppLayout />
    </ThemeProvider>
  ),
  notFoundComponent: NotFoundComponent,
});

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
