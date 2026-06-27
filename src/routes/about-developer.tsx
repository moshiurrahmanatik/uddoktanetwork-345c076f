import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Code2, Mail, Globe, MapPin, Facebook, ExternalLink, Heart, Sparkles, Upload, Loader2, Award, Rocket, Shield } from "lucide-react";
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
    <div className="space-y-5">
      <div>
        <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-emerald-700 dark:hover:text-emerald-400">
          <ArrowLeft className="h-3.5 w-3.5" /> হোম
        </Link>
      </div>

      {/* Bento grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-6 md:auto-rows-[minmax(120px,auto)]">
        {/* Hero tile — large */}
        <section className="relative overflow-hidden rounded-3xl p-6 sm:p-8 md:col-span-4 md:row-span-2 bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 text-emerald-50 shadow-[0_20px_60px_-20px_rgba(6,78,59,0.6)]">
          {/* Decorative rings */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-amber-300/10 blur-3xl" />
          <div className="pointer-events-none absolute -left-16 bottom-0 h-56 w-56 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:18px_18px]" />

          <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="relative shrink-0">
              <div className="absolute inset-0 -m-1 rounded-3xl bg-gradient-to-br from-amber-300 to-amber-500 blur-sm opacity-70" />
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="মোঃ মোশিউর রহমান আতিক"
                  width={104}
                  height={104}
                  loading="lazy"
                  className="relative h-26 w-26 sm:h-28 sm:w-28 rounded-3xl border-2 border-amber-300/60 object-cover"
                />
              ) : (
                <div className="relative flex h-28 w-28 items-center justify-center rounded-3xl border-2 border-amber-300/60 bg-emerald-900/60 backdrop-blur">
                  <Code2 className="h-12 w-12 text-amber-300" />
                </div>
              )}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-emerald-950 shadow-lg hover:bg-amber-300 disabled:opacity-60"
                    aria-label="ছবি আপলোড"
                  >
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
                </>
              )}
            </div>

            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-amber-200">
                <Sparkles className="h-3 w-3" /> ডেভেলপার পরিচিতি
              </div>
              <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">
                মোঃ মোশিউর রহমান <span className="bg-gradient-to-r from-amber-200 to-amber-400 bg-clip-text text-transparent">আতিক</span>
              </h1>
              <p className="mt-2 text-sm text-emerald-100/80 sm:text-base">
                ফুল-স্ট্যাক ইঞ্জিনিয়ার · "উদ্যোক্তা নেটওয়ার্ক"-এর ডিজাইনার ও নির্মাতা
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href="https://moshiur.lovable.app/" target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-amber-300">
                  <ExternalLink className="h-4 w-4" /> পোর্টফোলিও
                </a>
                <a href="mailto:moshiuratik@gmail.com"
                  className="inline-flex items-center gap-2 rounded-full border border-emerald-50/30 px-4 py-2 text-sm font-semibold text-emerald-50 transition hover:bg-emerald-50/10">
                  <Mail className="h-4 w-4" /> ইমেইল
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Stat tile — location */}
        <BentoTile className="md:col-span-2 bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-950/40 dark:to-amber-900/20 border-amber-200/60 dark:border-amber-800/40">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/90 text-emerald-950">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wide text-amber-700 dark:text-amber-300">অবস্থান</div>
              <div className="text-base font-semibold text-emerald-950 dark:text-amber-50">বাংলাদেশ</div>
            </div>
          </div>
        </BentoTile>

        {/* Stat tile — role */}
        <BentoTile className="md:col-span-2 bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/60 dark:border-emerald-800/40">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-amber-200">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wide text-emerald-700 dark:text-emerald-300">ভূমিকা</div>
              <div className="text-base font-semibold text-emerald-950 dark:text-emerald-50">নির্মাতা ও মেইনটেইনার</div>
            </div>
          </div>
        </BentoTile>

        {/* About — wide */}
        <section className="md:col-span-4 rounded-3xl border border-emerald-200/60 dark:border-emerald-900/50 bg-card p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-amber-200">
              <Sparkles className="h-4 w-4" />
            </div>
            <h2 className="text-base font-semibold">পরিচিতি</h2>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            "উদ্যোক্তা নেটওয়ার্ক" ওয়েবসাইটটি ইউনিয়ন পরিষদ, পৌরসভা ও সিটি কর্পোরেশনের সেবা প্রদানকারীদের
            (উদ্যোক্তা/ইউডিসি অপারেটর) জন্য তৈরি করা হয়েছে — দৈনিক হিসাব, আবেদন ট্র্যাকিং, জন্ম নিবন্ধন,
            ভোটার ডাটাবেস, ভি.জি.এফ কর্মসূচি ও আয়ের রিপোর্ট সহজ করতে। সম্পূর্ণ সিস্টেমটি ডিজাইন ও
            ডেভেলপ করেছেন <b className="text-emerald-800 dark:text-amber-200">মোঃ মোশিউর রহমান আতিক</b>।
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {["React", "TanStack Start", "Supabase", "Tailwind", "TypeScript"].map((t) => (
              <span key={t} className="rounded-full border border-emerald-200/70 dark:border-emerald-800/50 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                {t}
              </span>
            ))}
          </div>
        </section>

        {/* Value tile — Rocket */}
        <BentoTile className="md:col-span-2 bg-gradient-to-br from-emerald-700 to-emerald-800 text-emerald-50 border-emerald-900/50">
          <Rocket className="h-6 w-6 text-amber-300" />
          <div className="mt-3 text-lg font-semibold">দ্রুত ও নির্ভরযোগ্য</div>
          <p className="mt-1 text-xs text-emerald-100/80">অপ্টিমাইজড লোডিং, রিয়েল-টাইম সিঙ্ক ও স্কেলেবল আর্কিটেকচার।</p>
        </BentoTile>

        {/* Contact tiles */}
        <ContactBento
          icon={<Globe className="h-4 w-4" />}
          label="পোর্টফোলিও"
          value="moshiur.lovable.app"
          href="https://moshiur.lovable.app/"
          external
        />
        <ContactBento
          icon={<Mail className="h-4 w-4" />}
          label="ইমেইল"
          value="moshiuratik@gmail.com"
          href="mailto:moshiuratik@gmail.com"
        />
        <ContactBento
          icon={<Facebook className="h-4 w-4" />}
          label="ফেসবুক"
          value="facebook.com/moshiuratik"
          href="https://www.facebook.com/moshiuratik"
          external
        />

        {/* Footer note — wide */}
        <section className="md:col-span-6 rounded-3xl border border-amber-300/50 bg-gradient-to-r from-amber-50 via-amber-100/60 to-emerald-50 dark:from-amber-950/30 dark:via-emerald-950/30 dark:to-emerald-950/30 p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-amber-300">
              <Heart className="h-5 w-5" />
            </div>
            <div className="text-sm">
              <div className="font-semibold text-emerald-950 dark:text-amber-100">কোনো সমস্যা বা পরামর্শ?</div>
              <p className="mt-0.5 text-muted-foreground">
                ওয়েবসাইট সংক্রান্ত যেকোনো বাগ, ফিচার অনুরোধ বা কাস্টম ডেভেলপমেন্টের জন্য
                উপরের যোগাযোগ মাধ্যমে সরাসরি বার্তা পাঠাতে পারেন।
              </p>
            </div>
            <Shield className="ml-auto hidden h-8 w-8 text-emerald-700/50 dark:text-emerald-300/40 sm:block" />
          </div>
        </section>
      </div>
    </div>
  );
}

function BentoTile({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={`rounded-3xl border p-5 shadow-sm transition hover:shadow-md ${className}`}>
      {children}
    </div>
  );
}

function ContactBento({ icon, label, value, href, external }: {
  icon: React.ReactNode; label: string; value: string; href: string; external?: boolean;
}) {
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className="md:col-span-2 group rounded-3xl border border-emerald-200/60 dark:border-emerald-900/50 bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-amber-200 transition group-hover:bg-amber-400 group-hover:text-emerald-950">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="truncate text-sm font-semibold">{value}</div>
        </div>
        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition group-hover:text-amber-500" />
      </div>
    </a>
  );
}
