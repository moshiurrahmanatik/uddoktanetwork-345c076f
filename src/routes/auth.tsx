import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  LogIn, UserPlus, Mail, Lock, Eye, EyeOff, ArrowLeft, Phone, User as UserIcon,
  ShieldCheck, KeyRound, Loader2, CheckCircle2, AlertCircle, ArrowRight, Check,
  Fingerprint, Zap, Building2, Store, Sparkles,
} from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "লগইন / সাইন-আপ — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "ফোন নাম্বার দিয়ে দ্রুত লগইন বা সাইন-আপ করুন।" },
    ],
  }),
  component: AuthPage,
});

type Mode = "login" | "signup" | "forgot";
type LoginBy = "phone" | "email";
type AccountType = "udyokta" | "shop" | "freelancer";

const phoneSchema = z.string().trim().regex(/^(?:\+?88)?01[3-9]\d{8}$/, {
  message: "সঠিক বাংলাদেশি মোবাইল নাম্বার দিন (১১ ডিজিট, 01 দিয়ে শুরু)",
});
const emailSchema = z.string().trim().email({ message: "সঠিক ইমেইল দিন" }).max(255);
const passwordSchema = z.string().min(6, { message: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের" }).max(72);
const nameSchema = z.string().trim().min(2, { message: "নাম কমপক্ষে ২ অক্ষরের" }).max(100);

function normalizePhone(p: string) {
  const d = p.replace(/\D/g, "");
  if (d.startsWith("8801")) return "0" + d.slice(2);
  return d;
}
const syntheticEmailForPhone = (p: string) => `${p}@phone.local`;

function passwordStrength(p: string) {
  let s = 0;
  if (p.length >= 6) s++;
  if (p.length >= 10) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(s, 4);
}

function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const redirectingRef = useRef(false);

  const [mode, setMode] = useState<Mode>(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("ref")) return "signup";
    return "login";
  });
  const [loginBy, setLoginBy] = useState<LoginBy>("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState(() => {
    if (typeof window === "undefined") return "";
    return (new URLSearchParams(window.location.search).get("ref") || "").replace(/\D/g, "");
  });
  const [showPassword, setShowPassword] = useState(false);
  const [accountType, setAccountType] = useState<AccountType>("udyokta");
  const [capsOn, setCapsOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const v = localStorage.getItem("auth_remember");
    return v === null ? true : v === "1";
  });

  const persistRemember = (v: boolean) => {
    try {
      localStorage.setItem("auth_remember", v ? "1" : "0");
      sessionStorage.setItem("auth_session_alive", "1");
    } catch { /* ignore */ }
  };

  const routeByRole = async (uid: string) => {
    if (redirectingRef.current) return;
    redirectingRef.current = true;
    const [{ data: rolesData, error: rolesErr }, { data: prof }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", uid),
      supabase.from("profiles").select("account_type").eq("user_id", uid).maybeSingle(),
    ]);
    if (rolesErr) { redirectingRef.current = false; throw rolesErr; }
    const isAdmin = !!rolesData?.some((r) => r.role === "admin");
    const accType = (prof as any)?.account_type;
    toast.success(isAdmin ? "স্বাগতম, সুপার এডমিন" : "স্বাগতম! ড্যাশবোর্ডে নিয়ে যাচ্ছি…");
    const target = isAdmin ? "/admin" : accType === "shop" ? "/shop" : accType === "freelancer" ? "/freelancer" : "/dashboard";
    await navigate({ to: target, replace: true });
  };

  useEffect(() => {
    if (!loading && user) {
      void routeByRole(user.id).catch((err) => {
        redirectingRef.current = false;
        setError(err?.message ?? "রিডাইরেক্ট ব্যর্থ");
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  const friendlyError = (m: string) => {
    if (/Invalid login/i.test(m)) return "ফোন/ইমেইল বা পাসওয়ার্ড ভুল";
    if (/already registered|already exists|duplicate/i.test(m)) return "এই অ্যাকাউন্ট আগে থেকেই আছে";
    if (/rate limit/i.test(m)) return "অনেকবার চেষ্টা হয়েছে, একটু পরে চেষ্টা করুন";
    if (/Email not confirmed/i.test(m)) return "ইমেইল এখনও যাচাই হয়নি";
    if (/Password.*(pwned|leaked|compromised)/i.test(m)) return "এই পাসওয়ার্ডটি অনিরাপদ";
    return m;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setInfo(null); setBusy(true);
    persistRemember(rememberMe);
    try {
      if (mode === "forgot") {
        let target = email.trim();
        if (!target && phone.trim()) {
          const ph = normalizePhone(phone);
          phoneSchema.parse(ph);
          target = syntheticEmailForPhone(ph);
        }
        if (!target) throw new Error("ফোন বা ইমেইল দিন");
        const { error } = await supabase.auth.resetPasswordForEmail(target, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setInfo("রিসেট লিংক পাঠানো হয়েছে।");
        return;
      }

      const passParsed = passwordSchema.safeParse(password);
      if (!passParsed.success) throw new Error(passParsed.error.issues[0].message);

      if (mode === "signup") {
        const ph = normalizePhone(phone);
        const phoneOk = phoneSchema.safeParse(ph);
        if (!phoneOk.success) throw new Error(phoneOk.error.issues[0].message);
        const nameOk = nameSchema.safeParse(fullName);
        if (!nameOk.success) throw new Error(nameOk.error.issues[0].message);

        let realEmail: string | null = null;
        if (email.trim()) {
          const eOk = emailSchema.safeParse(email);
          if (!eOk.success) throw new Error(eOk.error.issues[0].message);
          realEmail = eOk.data;
        }

        const authEmail = realEmail ?? syntheticEmailForPhone(ph);
        const { error } = await supabase.auth.signUp({
          email: authEmail, password: passParsed.data,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
            data: { phone: ph, real_email: realEmail, full_name: nameOk.data, referral_code: referralCode.trim() || null, account_type: accountType },
          },
        });
        if (error) throw error;

        const { data: signIn, error: siErr } = await supabase.auth.signInWithPassword({
          email: authEmail, password: passParsed.data,
        });
        if (siErr || !signIn.user) {
          setInfo("অ্যাকাউন্ট তৈরি হয়েছে! এখন লগইন করুন।");
          setMode("login"); setPassword("");
        } else {
          await routeByRole(signIn.user.id);
        }
        return;
      }

      // LOGIN
      if (loginBy === "phone") {
        const ph = normalizePhone(phone);
        const phoneOk = phoneSchema.safeParse(ph);
        if (!phoneOk.success) throw new Error(phoneOk.error.issues[0].message);
        const authEmail = syntheticEmailForPhone(ph);
        const trial = await supabase.auth.signInWithPassword({ email: authEmail, password: passParsed.data });
        if (trial.error) {
          const { data: lookup } = await supabase.rpc("auth_email_for_phone", { p_phone: ph });
          if (typeof lookup === "string" && lookup) {
            const second = await supabase.auth.signInWithPassword({ email: lookup, password: passParsed.data });
            if (second.error) throw second.error;
            await routeByRole(second.data.user!.id);
            return;
          }
          throw trial.error;
        }
        await routeByRole(trial.data.user!.id);
      } else {
        const eOk = emailSchema.safeParse(email);
        if (!eOk.success) throw new Error(eOk.error.issues[0].message);
        const { data, error } = await supabase.auth.signInWithPassword({
          email: eOk.data, password: passParsed.data,
        });
        if (error) throw error;
        await routeByRole(data.user!.id);
      }
    } catch (err: any) {
      redirectingRef.current = false;
      setError(friendlyError(err?.message ?? "কিছু ভুল হয়েছে"));
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (m: Mode) => { setMode(m); setError(null); setInfo(null); };

  const strength = mode === "signup" ? passwordStrength(password) : 0;
  const strengthColors = ["bg-rose-500", "bg-orange-500", "bg-amber-500", "bg-lime-500", "bg-emerald-500"];
  const strengthLabels = ["খুবই দুর্বল", "দুর্বল", "মোটামুটি", "ভালো", "শক্তিশালী"];

  const phoneValid = useMemo(() => phoneSchema.safeParse(normalizePhone(phone)).success, [phone]);
  const emailValid = useMemo(() => (email ? emailSchema.safeParse(email).success : false), [email]);

  return (
    <div className="relative flex min-h-[100svh] w-full overflow-hidden bg-background text-foreground">
      {/* Ambient mesh + dot pattern background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "radial-gradient(color-mix(in oklab, var(--foreground) 18%, transparent) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
            maskImage:
              "radial-gradient(ellipse 80% 60% at 50% 40%, black, transparent 80%)",
          }}
        />
        <div
          className="animate-orb absolute -left-40 -top-40 h-[36rem] w-[36rem] rounded-full opacity-60 blur-[120px]"
          style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--primary) 65%, transparent) 0%, transparent 70%)" }}
        />
        <div
          className="animate-orb-rev absolute -right-40 top-32 h-[34rem] w-[34rem] rounded-full opacity-50 blur-[120px]"
          style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--accent) 60%, transparent) 0%, transparent 70%)" }}
        />
        <div
          className="animate-orb absolute -bottom-40 left-1/3 h-[32rem] w-[32rem] rounded-full opacity-45 blur-[120px]"
          style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--primary) 50%, transparent) 0%, transparent 70%)" }}
        />
      </div>

      {/* LEFT — Branding panel (desktop) */}
      <aside className="relative hidden w-1/2 flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
        <div
          className="absolute inset-0 -z-10"
          style={{
            background:
              "linear-gradient(135deg, color-mix(in oklab, var(--primary) 14%, transparent) 0%, color-mix(in oklab, var(--accent) 10%, transparent) 55%, transparent 100%)",
          }}
        />
        <div
          className="absolute inset-y-0 right-0 -z-10 w-px"
          style={{ background: "linear-gradient(to bottom, transparent, color-mix(in oklab, var(--border) 80%, transparent), transparent)" }}
        />

        <div className="flex items-center justify-between">
          <Link to="/" className="group inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/50 px-3.5 py-2 text-xs font-medium text-foreground/80 backdrop-blur-md transition hover:bg-background/80">
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            হোমে ফিরুন
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-success/40 bg-success/10 px-3 py-1.5 text-[11px] font-medium text-success backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            অনলাইন · নিরাপদ
          </div>
        </div>

        <div className="max-w-md animate-fade-in">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
            <Sparkles className="h-3 w-3" /> উদ্যোক্তা নেটওয়ার্ক
          </div>
          <h2 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight xl:text-5xl">
            ডিজিটাল সেবার <br />
            <span className="text-shine">সম্পূর্ণ ইকোসিস্টেম</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            ইউনিয়ন পরিষদ, পৌরসভা, সিটি কর্পোরেশনের উদ্যোক্তা থেকে কম্পিউটার দোকানের মালিক ও ফ্রিল্যান্সার — সবার কাজকে এক ছাদের নিচে নিয়ে এসেছি।
          </p>

          <div className="mt-8 grid gap-3">
            {[
              { icon: <Building2 className="h-4 w-4" />, title: "রোল-ভিত্তিক ড্যাশবোর্ড", desc: "প্রতিটি পেশার জন্য আলাদা ওয়ার্কস্পেস ও ফিচার" },
              { icon: <ShieldCheck className="h-4 w-4" />, title: "এন্ড-টু-এন্ড নিরাপত্তা", desc: "RLS ও এনক্রিপশনে সুরক্ষিত আপনার সব তথ্য" },
              { icon: <Zap className="h-4 w-4" />, title: "বিদ্যুৎগতির পারফরম্যান্স", desc: "হিসাব, রিপোর্ট ও আবেদন এক ক্লিকেই" },
            ].map((item, i) => (
              <div
                key={i}
                className="group flex items-start gap-3 rounded-2xl border border-border/50 bg-background/40 p-3.5 backdrop-blur-md transition hover:border-primary/40 hover:bg-background/70"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-accent/15 text-primary ring-1 ring-primary/20 transition group-hover:scale-105">
                  {item.icon}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground">{item.title}</div>
                  <div className="text-[12px] leading-snug text-muted-foreground">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-muted-foreground/80">
          <div>© {new Date().getFullYear()} উদ্যোক্তা নেটওয়ার্ক</div>
          <div>নির্মাতা · <span className="font-medium text-foreground/80">মোঃ মোশিউর রহমান আতিক</span></div>
        </div>
      </aside>

      {/* RIGHT — Form panel */}
      <main className="relative z-10 flex w-full flex-1 flex-col lg:w-1/2">
        <header className="flex items-center justify-between px-5 py-3 lg:hidden">
          <Link to="/" className="group inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/60 px-3 py-1.5 text-xs font-medium text-foreground/80 backdrop-blur-md transition hover:bg-background/80">
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            হোমে
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-success/40 bg-success/10 px-3 py-1.5 text-[11px] font-medium text-success backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            অনলাইন
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-8 pt-2 sm:px-6">
          <div className="mb-4 flex flex-col items-center text-center animate-fade-in lg:hidden">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-elegant">
              <Fingerprint className="h-6 w-6" />
            </div>
          </div>

          <div className="mb-5 w-full text-center lg:text-left animate-fade-in">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {mode === "forgot" ? "পাসওয়ার্ড " : mode === "signup" ? "শুরু করা যাক " : "ফিরে আসায় "}
              <span className="text-shine">
                {mode === "forgot" ? "রিসেট করুন" : mode === "signup" ? "🚀" : "স্বাগতম"}
              </span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {mode === "forgot"
                ? "নিবন্ধিত ফোন বা ইমেইল দিন — রিসেট লিংক পাঠিয়ে দিচ্ছি।"
                : mode === "signup"
                  ? "মাত্র এক মিনিটেই অ্যাকাউন্ট তৈরি — ফ্রি ট্রায়াল উপভোগ করুন।"
                  : "আপনার অ্যাকাউন্টে প্রবেশ করুন ও কাজ চালিয়ে যান।"}
            </p>
          </div>

          <div className="relative animate-fade-in">
            <div
              className="absolute -inset-px rounded-3xl opacity-60 blur-md"
              style={{
                background:
                  "linear-gradient(135deg, color-mix(in oklab, var(--primary) 40%, transparent), color-mix(in oklab, var(--accent) 40%, transparent))",
              }}
            />
            <div className="relative rounded-3xl border border-border/60 bg-card/80 p-6 shadow-glow backdrop-blur-xl sm:p-7">
              {mode !== "forgot" && (
                <div className="relative mb-5 grid grid-cols-2 rounded-2xl border border-border/60 bg-muted/40 p-1">
                  <div
                    className="absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-xl bg-gradient-to-br from-primary to-accent shadow-elegant transition-transform duration-300 ease-out"
                    style={{ transform: mode === "signup" ? "translateX(calc(100% + 4px))" : "translateX(0)" }}
                  />
                  <button type="button" onClick={() => switchMode("login")}
                    className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${mode === "login" ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                    <LogIn className="h-3.5 w-3.5" /> লগইন
                  </button>
                  <button type="button" onClick={() => switchMode("signup")}
                    className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${mode === "signup" ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                    <UserPlus className="h-3.5 w-3.5" /> সাইন-আপ
                  </button>
                </div>
              )}

              {mode === "login" && (
                <div className="mb-4 inline-flex w-full items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
                  <SegBtn active={loginBy === "phone"} onClick={() => setLoginBy("phone")} icon={<Phone className="h-3 w-3" />}>ফোন দিয়ে</SegBtn>
                  <SegBtn active={loginBy === "email"} onClick={() => setLoginBy("email")} icon={<Mail className="h-3 w-3" />}>ইমেইল দিয়ে</SegBtn>
                </div>
              )}

              <form onSubmit={submit} className="space-y-4" noValidate>
                {mode === "signup" && (
                  <div>
                    <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">আপনি কে?</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { key: "udyokta" as const, icon: <Building2 className="h-5 w-5" />, title: "উদ্যোক্তা", sub: "UDC/পৌর/সিটি" },
                        { key: "shop" as const, icon: <Store className="h-5 w-5" />, title: "দোকানদার", sub: "কম্পিউটার দোকান" },
                        { key: "freelancer" as const, icon: <Sparkles className="h-5 w-5" />, title: "ফ্রিল্যান্সার", sub: "প্রজেক্ট/ইনভয়েস" },
                      ].map((opt) => {
                        const active = accountType === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setAccountType(opt.key)}
                            className={`group relative flex flex-col items-center gap-1.5 overflow-hidden rounded-2xl border p-3 text-xs transition-all ${
                              active
                                ? "border-primary/60 bg-gradient-to-br from-primary/15 to-accent/10 text-foreground shadow-elegant"
                                : "border-border/60 bg-muted/30 text-muted-foreground hover:-translate-y-0.5 hover:border-border hover:text-foreground"
                            }`}
                          >
                            <span className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${active ? "bg-gradient-to-br from-primary to-accent text-primary-foreground" : "bg-background text-foreground"}`}>
                              {opt.icon}
                            </span>
                            <span className="font-semibold leading-none">{opt.title}</span>
                            <span className="text-[10px] leading-none text-muted-foreground">{opt.sub}</span>
                            {active && (
                              <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                <Check className="h-2.5 w-2.5" strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {mode === "signup" && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-primary/25 bg-primary/5 p-3 text-[11px] leading-relaxed text-muted-foreground">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>
                      <span className="font-semibold text-foreground">নোট:</span> অ্যাপ ব্যবহারের জন্য প্রতিদিন একবার{" "}
                      <span className="font-semibold text-primary">৳২</span> সার্ভিস চার্জ ব্যালেন্স থেকে কাটা হবে।
                    </span>
                  </div>
                )}

                {mode === "signup" && (
                  <Field label="পুরো নাম" icon={<UserIcon className="h-4 w-4" />}>
                    <input type="text" required autoComplete="name" value={fullName}
                      onChange={(e) => setFullName(e.target.value)} placeholder="যেমন: রহিম উদ্দিন"
                      maxLength={100} className={inputCls} />
                  </Field>
                )}

                {(mode === "signup" || (mode === "login" && loginBy === "phone") || mode === "forgot") && (
                  <Field
                    label={mode === "forgot" ? "ফোন (ঐচ্ছিক)" : "ফোন নাম্বার"}
                    icon={<Phone className="h-4 w-4" />}
                    valid={phone ? phoneValid : undefined}
                  >
                    <input type="tel" inputMode="numeric" autoComplete="tel"
                      required={mode !== "forgot"} value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01XXXXXXXXX" maxLength={14}
                      className={inputCls} />
                  </Field>
                )}

                {(mode === "signup" || (mode === "login" && loginBy === "email") || mode === "forgot") && (
                  <Field
                    label={mode === "login" ? "ইমেইল" : "ইমেইল (ঐচ্ছিক)"}
                    icon={<Mail className="h-4 w-4" />}
                    valid={email ? emailValid : undefined}
                  >
                    <input type="email" autoComplete="email"
                      required={mode === "login" && loginBy === "email"}
                      value={email} onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com" maxLength={255}
                      className={inputCls} />
                  </Field>
                )}

                {mode === "signup" && (
                  <Field label="রেফারেল কোড (ঐচ্ছিক)" icon={<Zap className="h-4 w-4" />}>
                    <input type="tel" inputMode="numeric" autoComplete="off" value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="রেফারকারীর মোবাইল নাম্বার" maxLength={14}
                      className={inputCls} />
                  </Field>
                )}

                {mode !== "forgot" && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">পাসওয়ার্ড</label>
                      {mode === "login" && (
                        <button type="button" onClick={() => switchMode("forgot")}
                          className="text-xs font-medium text-primary hover:underline">
                          ভুলে গেছেন?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input type={showPassword ? "text" : "password"} required minLength={6} maxLength={72}
                        autoComplete={mode === "signup" ? "new-password" : "current-password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyUp={(e) => setCapsOn(e.getModifierState && e.getModifierState("CapsLock"))}
                        placeholder="••••••••"
                        className="h-12 w-full rounded-2xl border border-border/60 bg-background/60 pl-10 pr-11 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition focus:border-primary/50 focus:bg-background focus:ring-2 focus:ring-primary/20" />
                      <button type="button" onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground" tabIndex={-1}>
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>

                    {capsOn && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-warning">
                        <AlertCircle className="h-3 w-3" /> Caps Lock চালু আছে
                      </p>
                    )}

                    {mode === "signup" && password.length > 0 && (
                      <div className="mt-2.5">
                        <div className="flex gap-1">
                          {[0, 1, 2, 3].map((i) => (
                            <div key={i} className={`h-1.5 flex-1 rounded-full transition-all ${i < strength ? strengthColors[strength] : "bg-muted"}`} />
                          ))}
                        </div>
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          পাসওয়ার্ডের শক্তি: <span className="font-semibold text-foreground">{strengthLabels[strength]}</span>
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {mode === "login" && (
                  <label className="flex cursor-pointer select-none items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/30 px-4 py-3 transition hover:border-primary/40 hover:bg-muted/50">
                    <span className="flex items-center gap-3">
                      <span className={`relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${rememberMe ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}>
                        {rememberMe && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <span className="text-xs font-semibold text-foreground">আমাকে মনে রাখুন</span>
                    </span>
                    <span className="text-[10px] text-muted-foreground">৩০ দিন</span>
                    <input type="checkbox" className="sr-only" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                  </label>
                )}

                {error && (
                  <div className="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive animate-fade-in">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
                  </div>
                )}
                {info && (
                  <div className="flex items-start gap-2 rounded-2xl border border-success/30 bg-success/10 px-4 py-3 text-xs text-success animate-fade-in">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /><span>{info}</span>
                  </div>
                )}

                <button type="submit" disabled={busy}
                  className="group relative inline-flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-accent px-4 text-sm font-semibold text-primary-foreground shadow-elegant transition-all hover:shadow-glow active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60">
                  <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> :
                    mode === "forgot" ? <KeyRound className="h-4 w-4" /> :
                    mode === "signup" ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                  <span>
                    {busy ? "অপেক্ষা করুন…" :
                      mode === "forgot" ? "রিসেট লিংক পাঠান" :
                      mode === "signup" ? "অ্যাকাউন্ট তৈরি করুন" : "লগইন করুন"}
                  </span>
                  {!busy && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
                </button>
              </form>

              <div className="mt-5 border-t border-border/60 pt-4 text-center text-xs text-muted-foreground">
                {mode === "forgot" ? (
                  <button onClick={() => switchMode("login")} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                    <ArrowLeft className="h-3 w-3" /> লগইনে ফিরুন
                  </button>
                ) : mode === "login" ? (
                  <>নতুন এখানে?{" "}
                    <button onClick={() => switchMode("signup")} className="font-semibold text-primary hover:underline">
                      বিনামূল্যে অ্যাকাউন্ট খুলুন
                    </button>
                  </>
                ) : (
                  <>আগে থেকেই অ্যাকাউন্ট আছে?{" "}
                    <button onClick={() => switchMode("login")} className="font-semibold text-primary hover:underline">
                      লগইন করুন
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[11px] text-muted-foreground lg:justify-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/50 px-3 py-1 backdrop-blur-md">
              <ShieldCheck className="h-3 w-3 text-success" /> SSL সুরক্ষিত
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/50 px-3 py-1 backdrop-blur-md">
              <Zap className="h-3 w-3 text-warning" /> দ্রুত · নির্ভরযোগ্য
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/50 px-3 py-1 backdrop-blur-md">
              <Fingerprint className="h-3 w-3 text-primary" /> প্রাইভেসি ফার্স্ট
            </span>
          </div>

          <p className="mt-4 text-center text-[10px] text-muted-foreground/70 lg:hidden">
            © {new Date().getFullYear()} উদ্যোক্তা নেটওয়ার্ক
          </p>
        </div>
      </main>
    </div>
  );
}

const inputCls = "h-12 w-full rounded-xl border border-border/60 bg-background/60 pl-10 pr-9 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition focus:border-primary/50 focus:bg-background focus:ring-2 focus:ring-primary/20";

function Field({ label, icon, valid, children }: {
  label: string; icon: React.ReactNode; valid?: boolean; children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span>
        {children}
        {valid !== undefined && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
            {valid
              ? <Check className="h-4 w-4 text-success" />
              : <AlertCircle className="h-4 w-4 text-warning" />}
          </span>
        )}
      </div>
    </div>
  );
}

function SegBtn({ active, onClick, icon, children }: {
  active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <button type="button" onClick={onClick}
      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition ${
        active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}>
      {icon} {children}
    </button>
  );
}

