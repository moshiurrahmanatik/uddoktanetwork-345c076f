import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Code2, Mail, Globe, MapPin, Facebook, ExternalLink, Heart, Sparkles, Upload, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useProfile } from "@/hooks/use-profile";
import { getSetting, uploadDeveloperPhoto } from "@/lib/app-settings";
import { toast } from "sonner";

const DEV_URL = "https://uddoktamanagement.lovable.app/about-developer";
const DEV_TITLE = "ডেভেলপার পরিচিতি — মোঃ মোশিউর রহমান আতিক";
const DEV_DESC = "এই ওয়েবসাইটের নির্মাতা মোঃ মোশিউর রহমান আতিকের পরিচিতি ও যোগাযোগ।";

export const Route = createFileRoute("/about-developer")({
  head: () => ({
    meta: [
      { title: DEV_TITLE },
      { name: "description", content: DEV_DESC },
      { property: "og:title", content: DEV_TITLE },
      { property: "og:description", content: DEV_DESC },
      { property: "og:url", content: DEV_URL },
      { property: "og:type", content: "profile" },
    ],
    links: [{ rel: "canonical", href: DEV_URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Person",
          name: "মোঃ মোশিউর রহমান আতিক",
          alternateName: "Md. Moshiur Rahman Atik",
          jobTitle: "Developer",
          url: DEV_URL,
          worksFor: { "@type": "Organization", name: "উদ্যোক্তা ব্যবস্থাপনা" },
        }),
      },
    ],
  }),
  component: AboutDeveloper,
});

function AboutDeveloper() {
  const { isAdmin } = useProfile();
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getSetting<{ url: string }>("developer_photo_url").then((v) => {
      if (v?.url) setPhotoUrl(v.url);
    });
  }, []);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("শুধু ছবি আপলোড করুন");
      return;
    }
    setUploading(true);
    try {
      const url = await uploadDeveloperPhoto(file);
      setPhotoUrl(`${url}?t=${Date.now()}`);
      toast.success("ছবি আপডেট হয়েছে");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "আপলোড ব্যর্থ");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" /> হোম
        </Link>
      </div>

      <section className="hero-mesh relative overflow-hidden rounded-3xl px-5 py-8 text-primary-foreground shadow-glow sm:px-8 sm:py-10">
        <div className="relative z-10 flex flex-wrap items-center gap-4">
          <div className="relative">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="মোঃ মোশিউর রহমান আতিক"
                width={80}
                height={80}
                loading="lazy"
                className="h-20 w-20 rounded-2xl border-2 border-primary-foreground/30 object-cover shadow-card"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-primary-foreground/15 backdrop-blur">
                <Code2 className="h-10 w-10" />
              </div>
            )}
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-background text-foreground shadow-card hover:bg-muted disabled:opacity-60"
                  aria-label="ছবি আপলোড"
                  title="ছবি আপলোড"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
              </>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-wide opacity-80">ডেভেলপার</div>
            <h1 className="text-2xl font-bold sm:text-3xl">মোঃ মোশিউর রহমান আতিক</h1>
            <p className="mt-1 text-sm opacity-90">ওয়েব ডেভেলপার · ফুল-স্ট্যাক ইঞ্জিনিয়ার · এই ওয়েবসাইটের নির্মাতা</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold">পরিচিতি</h2>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          “উদ্যোক্তা ব্যবস্থাপনা” ওয়েবসাইটটি ইউনিয়ন পরিষদ, পৌরসভা ও সিটি কর্পোরেশনের সেবা প্রদানকারীদের
          (উদ্যোক্তা/ইউডিসি অপারেটর) জন্য তৈরি করা হয়েছে — দৈনিক হিসাব, আবেদন ট্র্যাকিং, জন্ম নিবন্ধন,
          ভোটার ডাটাবেস, ভি.জি.এফ কর্মসূচি ও আয়ের রিপোর্ট সহজ করতে। এই সম্পূর্ণ সিস্টেমটি ডিজাইন ও
          ডেভেলপ করেছেন <b>মোঃ মোশিউর রহমান আতিক</b>।
        </p>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <Mail className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold">যোগাযোগ</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ContactRow icon={<Globe className="h-4 w-4" />} label="পোর্টফোলিও / ওয়েবসাইট"
            value="moshiur.lovable.app" href="https://moshiur.lovable.app/" external />
          <ContactRow icon={<Mail className="h-4 w-4" />} label="ইমেইল"
            value="moshiuratik@gmail.com" href="mailto:moshiuratik@gmail.com" />
          <ContactRow icon={<Facebook className="h-4 w-4" />} label="ফেসবুক"
            value="ফেসবুকে মেসেজ" href="https://www.facebook.com/moshiuratik" external />
          <ContactRow icon={<MapPin className="h-4 w-4" />} label="অবস্থান" value="বাংলাদেশ" />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="https://moshiur.lovable.app/" target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
            <ExternalLink className="h-4 w-4" /> পোর্টফোলিও দেখুন
          </a>
          <a href="mailto:moshiuratik@gmail.com"
            className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted">
            <Mail className="h-4 w-4" /> ইমেইল করুন
          </a>
        </div>
      </section>

      <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
        <div className="flex items-start gap-3">
          <Heart className="mt-0.5 h-5 w-5 text-primary" />
          <div className="text-sm">
            <div className="font-semibold">কোনো সমস্যা বা পরামর্শ?</div>
            <p className="text-muted-foreground">
              ওয়েবসাইট সংক্রান্ত যেকোনো বাগ, ফিচার অনুরোধ বা কাস্টম ডেভেলপমেন্টের জন্য
              উপরের যোগাযোগ মাধ্যমে সরাসরি বার্তা পাঠাতে পারেন।
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function ContactRow({ icon, label, value, href, external }: {
  icon: React.ReactNode; label: string; value: string; href?: string; external?: boolean;
}) {
  const inner = (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-background p-3 transition-colors hover:border-primary hover:bg-primary/5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-muted-foreground">{label}</div>
        <div className="truncate text-sm font-medium">{value}</div>
      </div>
      {href && <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
    </div>
  );
  if (!href) return inner;
  return <a href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>{inner}</a>;
}
