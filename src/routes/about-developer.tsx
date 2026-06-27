import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Code2, Mail, Globe, MapPin, Facebook, ExternalLink, Heart, Sparkles, Upload, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useProfile } from "@/hooks/use-profile";
import { getSetting, uploadDeveloperPhoto } from "@/lib/app-settings";
import { toast } from "sonner";

const DEV_URL = "https://uddoktanetwork.com/about-developer";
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
          worksFor: { "@type": "Organization", name: "উদ্যোক্তা নেটওয়ার্ক" },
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
    <div className="relative mx-auto max-w-5xl">
      {/* Ambient background orbs */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 -left-16 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute top-40 -right-16 h-80 w-80 rounded-full bg-accent/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
      </div>

      <div className="mb-6">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" /> হোমে ফিরুন
        </Link>
      </div>

      {/* HERO — asymmetric split with floating portrait */}
      <section className="relative overflow-hidden rounded-[2rem] border border-border/60 bg-gradient-to-br from-card via-card to-primary/5 p-6 shadow-card sm:p-10">
        <div aria-hidden className="absolute inset-0 opacity-[0.04] [background-image:radial-gradient(circle_at_1px_1px,currentColor_1px,transparent_0)] [background-size:24px_24px]" />
        <div className="relative grid items-center gap-8 sm:grid-cols-[auto,1fr]">
          {/* Portrait with rotating gradient ring */}
          <div className="relative mx-auto sm:mx-0">
            <div aria-hidden className="absolute -inset-2 rounded-[2rem] bg-gradient-to-tr from-primary via-accent to-primary opacity-70 blur-md" />
            <div className="relative">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="মোঃ মোশিউর রহমান আতিক"
                  width={144}
                  height={144}
                  loading="lazy"
                  className="relative h-32 w-32 rounded-[1.75rem] border-4 border-background object-cover shadow-glow sm:h-36 sm:w-36"
                />
              ) : (
                <div className="relative flex h-32 w-32 items-center justify-center rounded-[1.75rem] border-4 border-background bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-glow sm:h-36 sm:w-36">
                  <Code2 className="h-14 w-14" />
                </div>
              )}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-card transition-transform hover:scale-110 disabled:opacity-60"
                    aria-label="ছবি আপলোড"
                  >
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
                </>
              )}
            </div>
            {/* Online status dot */}
            <div className="absolute -top-1 left-1 flex items-center gap-1.5 rounded-full border border-border bg-background/90 px-2 py-1 text-[10px] font-semibold shadow-card backdrop-blur">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              উপলব্ধ
            </div>
          </div>

          <div className="min-w-0 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
              <Sparkles className="h-3 w-3" /> Creator & Maintainer
            </div>
            <h1 className="mt-3 bg-gradient-to-br from-foreground via-foreground to-primary bg-clip-text text-3xl font-extrabold leading-tight text-transparent sm:text-4xl">
              মোঃ মোশিউর রহমান আতিক
            </h1>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              ফুল-স্ট্যাক ওয়েব ডেভেলপার · প্রোডাক্ট ডিজাইনার
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
              {["React", "TypeScript", "Supabase", "Tailwind", "UI/UX"].map((t) => (
                <span key={t} className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur">
                  {t}
                </span>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
              <a href="https://moshiur.lovable.app/" target="_blank" rel="noopener noreferrer"
                className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary to-accent px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-[1.03]">
                <ExternalLink className="h-4 w-4 transition-transform group-hover:rotate-12" /> পোর্টফোলিও
              </a>
              <a href="mailto:moshiuratik@gmail.com"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-5 py-2.5 text-sm font-semibold backdrop-blur hover:bg-muted">
                <Mail className="h-4 w-4" /> ইমেইল
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* STATS strip */}
      <section className="mt-6 grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { k: "৫+", v: "বছরের অভিজ্ঞতা" },
          { k: "২০+", v: "সফল প্রজেক্ট" },
          { k: "১০০%", v: "ডেডিকেশন" },
        ].map((s) => (
          <div key={s.v} className="group relative overflow-hidden rounded-2xl border border-border bg-card p-4 text-center shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/40">
            <div className="bg-gradient-to-br from-primary to-accent bg-clip-text text-2xl font-extrabold text-transparent sm:text-3xl">{s.k}</div>
            <div className="mt-1 text-[11px] text-muted-foreground sm:text-xs">{s.v}</div>
          </div>
        ))}
      </section>

      {/* ABOUT + CONTACT — bento layout */}
      <section className="mt-6 grid gap-4 lg:grid-cols-5">
        {/* About — wide */}
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-card lg:col-span-3">
          <div aria-hidden className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/10 blur-2xl" />
          <div className="relative">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-border bg-background/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
              <Sparkles className="h-3 w-3" /> পরিচিতি
            </div>
            <h2 className="text-xl font-bold sm:text-2xl">গল্পটা “উদ্যোক্তা নেটওয়ার্ক”-এর</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
              ইউনিয়ন পরিষদ, পৌরসভা ও সিটি কর্পোরেশনের সেবা প্রদানকারীদের (উদ্যোক্তা/ইউডিসি অপারেটর) জন্য
              তৈরি একটি পূর্ণাঙ্গ ডিজিটাল প্ল্যাটফর্ম — দৈনিক হিসাব, আবেদন ট্র্যাকিং, জন্ম নিবন্ধন, ভোটার
              ডাটাবেস, ভি.জি.এফ কর্মসূচি ও আয়ের রিপোর্ট সবকিছু এক জায়গায়। সম্পূর্ণ সিস্টেমটি ডিজাইন ও
              ডেভেলপ করেছেন <span className="font-semibold text-foreground">মোঃ মোশিউর রহমান আতিক</span>।
            </p>
          </div>
        </div>

        {/* Contact card — narrow */}
        <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-card to-primary/5 p-6 shadow-card lg:col-span-2">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-background/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
            <Mail className="h-3 w-3" /> যোগাযোগ
          </div>
          <div className="space-y-2.5">
            <ContactRow icon={<Globe className="h-4 w-4" />} label="ওয়েবসাইট"
              value="moshiur.lovable.app" href="https://moshiur.lovable.app/" external />
            <ContactRow icon={<Mail className="h-4 w-4" />} label="ইমেইল"
              value="moshiuratik@gmail.com" href="mailto:moshiuratik@gmail.com" />
            <ContactRow icon={<Facebook className="h-4 w-4" />} label="ফেসবুক"
              value="@moshiuratik" href="https://www.facebook.com/moshiuratik" external />
            <ContactRow icon={<MapPin className="h-4 w-4" />} label="অবস্থান" value="বাংলাদেশ" />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mt-6 overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-accent/10 p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-glow">
              <Heart className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold sm:text-lg">কোনো সমস্যা বা পরামর্শ?</div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                বাগ রিপোর্ট, ফিচার অনুরোধ বা কাস্টম ডেভেলপমেন্টের জন্য সরাসরি বার্তা পাঠান।
              </p>
            </div>
          </div>
          <a href="mailto:moshiuratik@gmail.com"
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90">
            <Mail className="h-4 w-4" /> বার্তা দিন
          </a>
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
