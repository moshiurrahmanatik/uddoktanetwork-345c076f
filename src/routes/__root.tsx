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
      { title: "জন্ম নিবন্ধন ও ভোটার তালিকা অনুসন্ধান" },
      { name: "description", content: "Excel ফাইল আপলোড করে জন্ম নিবন্ধনের তথ্য অনুসন্ধান করুন। পিডিএফ আপলোড করুন এবং ভোটার খুঁজুন। ভোটার তালিকা সার্চ সিস্টেম।" },
      { property: "og:title", content: "জন্ম নিবন্ধন ও ভোটার তালিকা অনুসন্ধান" },
      { name: "twitter:title", content: "জন্ম নিবন্ধন ও ভোটার তালিকা অনুসন্ধান" },
      { property: "og:description", content: "Excel ফাইল আপলোড করে জন্ম নিবন্ধনের তথ্য অনুসন্ধান করুন। পিডিএফ আপলোড করুন এবং ভোটার খুঁজুন। ভোটার তালিকা সার্চ সিস্টেম।" },
      { name: "twitter:description", content: "Excel ফাইল আপলোড করে জন্ম নিবন্ধনের তথ্য অনুসন্ধান করুন। পিডিএফ আপলোড করুন এবং ভোটার খুঁজুন। ভোটার তালিকা সার্চ সিস্টেম।" },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/4f1dcf72-db86-4711-8108-64ca05415fe8" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/4f1dcf72-db86-4711-8108-64ca05415fe8" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "stylesheet", href: "https://banglawebfonts.pages.dev/css/bornomala.css" },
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
