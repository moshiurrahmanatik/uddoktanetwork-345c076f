import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Code2, Mail, Globe, MapPin, Facebook, ExternalLink, Heart, Upload, Loader2, Sparkles, Quote, Calendar, Award, Users, Github, Linkedin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useProfile } from "@/hooks/use-profile";
import { getSetting, uploadDeveloperPhoto } from "@/lib/app-settings";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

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
    <div className="mx-auto w-full max-w-4xl space-y-8 px-2 py-6 sm:px-4 sm:py-10">


      {/* Top bar */}
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" /> হোম
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[10px] uppercase tracking-widest text-muted-foreground">
          <Sparkles className="h-3 w-3" /> Issue No. 01 · Developer Profile
        </span>
      </div>

      {/* Magazine hero — featured story */}
      <section className="grid gap-6 md:grid-cols-12">
        {/* Cover image */}
        <div className="md:col-span-5">
          <div className="group relative overflow-hidden rounded-3xl border border-border bg-card shadow-card">
            <div className="aspect-[1/1] w-full bg-gradient-to-br from-primary/15 via-primary/5 to-background">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="মোঃ মোশিউর রহমান আতিক"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Code2 className="h-24 w-24 text-primary/40" />
                </div>
              )}
            </div>
            {/* corner stamp */}
            <div className="absolute left-4 top-4 rounded-full bg-background/85 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-foreground backdrop-blur">
              The Maker
            </div>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-background text-foreground shadow-card hover:bg-muted disabled:opacity-60"
                  aria-label="ছবি আপলোড"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
              </>
            )}
          </div>
        </div>

        {/* Editorial text */}
        <div className="md:col-span-7 flex flex-col justify-center">
          <div className="mb-3 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            <span className="h-px w-8 bg-primary" /> Featured Builder
          </div>
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
            মোঃ মোশিউর <span className="bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">রহমান আতিক</span>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground first-letter:float-left first-letter:mr-2 first-letter:text-5xl first-letter:font-bold first-letter:text-primary">
            ফুল-স্ট্যাক ইঞ্জিনিয়ার ও “উদ্যোক্তা নেটওয়ার্ক”-এর স্রষ্টা। ইউনিয়ন পরিষদ ও স্থানীয় সরকারের ডিজিটাল সেবাকে আরও সহজ, দ্রুত ও আধুনিক করতে কাজ করছেন।
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <a href="https://moshiur.lovable.app/" target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90">
              <ExternalLink className="h-4 w-4" /> পোর্টফোলিও
            </a>
            <a href="mailto:moshiuratik@gmail.com"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-semibold hover:bg-muted">
              <Mail className="h-4 w-4" /> ইমেইল
            </a>
            <a href="https://www.facebook.com/moshiuratik" target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-semibold hover:bg-muted">
              <Facebook className="h-4 w-4" /> ফেসবুক
            </a>
          </div>

          {/* mini meta strip */}
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> বাংলাদেশ</span>
            <span className="inline-flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" /> Since 2023</span>
            <span className="inline-flex items-center gap-1.5"><Award className="h-3.5 w-3.5" /> Full-stack · UX</span>
          </div>
        </div>
      </section>

      {/* Pull quote */}
      <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-background p-6 sm:p-10">
        <Quote className="absolute -left-4 -top-4 h-32 w-32 text-primary/10" />
        <blockquote className="relative max-w-3xl text-lg font-medium leading-relaxed sm:text-2xl">
          “প্রযুক্তি তখনই সফল, যখন একজন গ্রামীণ উদ্যোক্তা সেটা ব্যবহার করে তাঁর সেবাকে আরও দ্রুত ও নির্ভুলভাবে মানুষের কাছে পৌঁছে দিতে পারেন।”
        </blockquote>
        <div className="relative mt-4 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          — মোঃ মোশিউর রহমান আতিক
        </div>
      </section>

      {/* Two-column editorial body */}
      <section className="grid gap-6 md:grid-cols-12">
        <article className="md:col-span-7 rounded-2xl border border-border bg-card p-6 shadow-card">
          <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">The Story</div>
          <h2 className="mb-4 text-2xl font-bold leading-snug">কেন “উদ্যোক্তা নেটওয়ার্ক”?</h2>
          <div className="columns-1 gap-6 text-sm leading-relaxed text-muted-foreground sm:columns-2">
            <p className="mb-3">
              দেশের হাজারো ইউনিয়ন ডিজিটাল সেন্টার (UDC), পৌরসভা ও সিটি কর্পোরেশনের উদ্যোক্তারা প্রতিদিন জন্ম নিবন্ধন, ভোটার তথ্য, কর আদায়, ভিজিএফ বিতরণসহ অসংখ্য সেবা পরিচালনা করেন।
            </p>
            <p className="mb-3">
              এই কাজগুলোকে একটি ছাদের নিচে আনতে — হিসাব, রিপোর্ট, রসিদ, কাস্টমার ম্যানেজমেন্ট, AI সহায়ক — সবকিছু নিয়ে তৈরি হয়েছে এই প্ল্যাটফর্ম।
            </p>
            <p>
              লক্ষ্য একটাই: <b className="text-foreground">সময় বাঁচানো, ভুল কমানো, এবং সেবাকে আধুনিক করা।</b>
            </p>
          </div>
        </article>

        {/* Sidebar facts */}
        <aside className="md:col-span-5 space-y-3">
          <ContactRow icon={<Globe className="h-4 w-4" />} label="Portfolio" value="moshiur.lovable.app" href="https://moshiur.lovable.app/" external />
          <ContactRow icon={<Mail className="h-4 w-4" />} label="Email" value="moshiuratik@gmail.com" href="mailto:moshiuratik@gmail.com" />
          <ContactRow icon={<Facebook className="h-4 w-4" />} label="Facebook" value="facebook.com/moshiuratik" href="https://www.facebook.com/moshiuratik" external />
          <ContactRow icon={<MapPin className="h-4 w-4" />} label="Location" value="বাংলাদেশ" />
        </aside>
      </section>

      {/* Team */}
      <TeamSection />

      {/* Footer CTA */}

      <section className="rounded-3xl border border-primary/30 bg-primary/5 p-6 sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Heart className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold">কোনো সমস্যা বা পরামর্শ?</div>
              <p className="text-sm text-muted-foreground">বাগ রিপোর্ট, ফিচার অনুরোধ বা কাস্টম ডেভেলপমেন্ট — সরাসরি জানান।</p>
            </div>
          </div>
          <a href="mailto:moshiuratik@gmail.com"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90">
            <Mail className="h-4 w-4" /> বার্তা পাঠান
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
    <div className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-card">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{label}</div>
        <div className="truncate text-sm font-medium">{value}</div>
      </div>
      {href && <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />}
    </div>
  );
  if (!href) return inner;
  return <a href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>{inner}</a>;
}

type TeamMember = {
  name: string;
  role: string;
  initials: string;
  tagline: string;
  bio: string;
  skills: string[];
  email?: string;
  facebook?: string;
  github?: string;
  linkedin?: string;
  website?: string;
  accent: string;
};

const TEAM: TeamMember[] = [
  {
    name: "মোঃ মোশিউর রহমান আতিক",
    role: "Founder · Lead Developer",
    initials: "MA",
    tagline: "Full-stack ইঞ্জিনিয়ার ও প্ল্যাটফর্মের স্রষ্টা",
    bio: "৫+ বছর ফুল-স্ট্যাক ডেভেলপমেন্ট অভিজ্ঞতা। React, TypeScript, Supabase ও Edge Computing-এ বিশেষজ্ঞ। ‘উদ্যোক্তা নেটওয়ার্ক’-এর প্রতিটি ফিচার ডিজাইন, কোডিং ও মেইনটেইন করেন।",
    skills: ["React", "TypeScript", "Supabase", "TanStack", "UI/UX"],
    email: "moshiuratik@gmail.com",
    facebook: "https://www.facebook.com/moshiuratik",
    website: "https://moshiur.lovable.app/",
    accent: "from-primary/30 to-primary/5",
  },
  {
    name: "প্রোডাক্ট অ্যাডভাইজরি বোর্ড",
    role: "Field Experts · UDC Operators",
    initials: "PA",
    tagline: "মাঠপর্যায়ের উদ্যোক্তাদের পরামর্শদাতা প্যানেল",
    bio: "দেশের বিভিন্ন ইউনিয়ন ডিজিটাল সেন্টারের অভিজ্ঞ উদ্যোক্তাদের একটি স্বেচ্ছাসেবী প্যানেল, যারা প্রতিটি ফিচার বাস্তব ব্যবহারের অভিজ্ঞতা থেকে যাচাই করেন।",
    skills: ["Field Testing", "Workflow", "Feedback"],
    accent: "from-amber-500/25 to-amber-500/5",
  },
  {
    name: "সাপোর্ট ও কমিউনিটি",
    role: "Customer Success",
    initials: "SC",
    tagline: "২৪/৭ সহায়তা ও কমিউনিটি বিল্ডিং",
    bio: "ব্যবহারকারীদের প্রশ্ন, বাগ রিপোর্ট ও ফিচার অনুরোধ গ্রহণ করে দ্রুততম সময়ে সমাধান নিশ্চিত করে।",
    skills: ["Support", "Docs", "Community"],
    email: "moshiuratik@gmail.com",
    accent: "from-emerald-500/25 to-emerald-500/5",
  },
];

function TeamSection() {
  const [open, setOpen] = useState<TeamMember | null>(null);
  return (
    <section>
      <div className="mb-5 flex items-end justify-between">
        <div>
          <div className="mb-1 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
            <Users className="h-3.5 w-3.5" /> The Team
          </div>
          <h2 className="text-2xl font-bold leading-snug">যাদের হাত ধরে এই প্ল্যাটফর্ম</h2>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TEAM.map((m) => (
          <button
            key={m.name}
            type="button"
            onClick={() => setOpen(m)}
            className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 text-left shadow-card transition-all hover:-translate-y-1 hover:border-primary hover:shadow-glow"
          >
            <div className={`absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${m.accent} blur-2xl transition-opacity group-hover:opacity-100`} />
            <div className="relative">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/60 text-lg font-bold text-primary-foreground shadow-card">
                {m.initials}
              </div>
              <div className="mt-4 text-base font-bold leading-tight">{m.name}</div>
              <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-widest text-primary">{m.role}</div>
              <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{m.tagline}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {m.skills.slice(0, 3).map((s) => (
                  <span key={s} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">{s}</span>
                ))}
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
                বায়ো দেখুন <ExternalLink className="h-3 w-3" />
              </div>
            </div>
          </button>
        ))}
      </div>

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-lg">
          {open && (
            <>
              <DialogHeader>
                <div className="mb-3 flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/60 text-lg font-bold text-primary-foreground">
                    {open.initials}
                  </div>
                  <div className="min-w-0">
                    <DialogTitle className="truncate text-lg">{open.name}</DialogTitle>
                    <div className="text-[11px] font-semibold uppercase tracking-widest text-primary">{open.role}</div>
                  </div>
                </div>
                <DialogDescription className="text-sm leading-relaxed">{open.bio}</DialogDescription>
              </DialogHeader>

              <div className="mt-2">
                <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">দক্ষতা</div>
                <div className="flex flex-wrap gap-1.5">
                  {open.skills.map((s) => (
                    <span key={s} className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium">{s}</span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {open.email && (
                  <a href={`mailto:${open.email}`} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90">
                    <Mail className="h-3.5 w-3.5" /> ইমেইল
                  </a>
                )}
                {open.website && (
                  <a href={open.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold hover:bg-muted">
                    <Globe className="h-3.5 w-3.5" /> ওয়েবসাইট
                  </a>
                )}
                {open.facebook && (
                  <a href={open.facebook} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold hover:bg-muted">
                    <Facebook className="h-3.5 w-3.5" /> Facebook
                  </a>
                )}
                {open.github && (
                  <a href={open.github} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold hover:bg-muted">
                    <Github className="h-3.5 w-3.5" /> GitHub
                  </a>
                )}
                {open.linkedin && (
                  <a href={open.linkedin} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold hover:bg-muted">
                    <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                  </a>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

