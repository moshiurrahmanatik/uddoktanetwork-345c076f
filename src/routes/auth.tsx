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
    <div className="relative flex min-h-[100svh] w-full bg-background text-foreground">
      {/* Themed mesh background — fixed so it never causes scroll/overflow */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden grid-bg">
        <div
          className="animate-orb absolute -left-32 top-[-10rem] h-[34rem] w-[34rem] rounded-full opacity-60 blur-[120px]"
          style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--primary) 60%, transparent) 0%, transparent 70%)" }}
        />
        <div
          className="animate-orb-rev absolute -right-32 top-40 h-[32rem] w-[32rem] rounded-full opacity-50 blur-[120px]"
          style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--accent) 55%, transparent) 0%, transparent 70%)" }}
        />
        <div
          className="animate-orb absolute bottom-[-12rem] left-1/3 h-[30rem] w-[30rem] rounded-full opacity-40 blur-[120px]"
          style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--primary) 45%, transparent) 0%, transparent 70%)" }}
        />
      </div>

      {/* LEFT — Branding panel (desktop only) */}
      <aside className="relative hidden w-1/2 flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
        <div
          className="absolute inset-0 -z-10"
          style={{
            background:
              "linear-gradient(135deg, color-mix(in oklab, var(--primary) 18%, transparent) 0%, color-mix(in oklab, var(--accent) 14%, transparent) 60%, transparent 100%)",
          }}
        />
        <div
          className="absolute inset-y-0 right-0 -z-10 w-px"
          style={{ background: "linear-gradient(to bottom, transparent, color-mix(in oklab, var(--border) 80%, transparent), transparent)" }}
        />

        {/* Logo + back */}
        <div className="flex items-center justify-between">
          <Link to="/" className="group inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/60 px-3 py-1.5 text-xs font-medium text-foreground/80 backdrop-blur transition hover:bg-background/80">
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            হোমে ফিরুন
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/60 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            সিস্টেম সক্রিয়
          </div>
        </div>

        {/* Hero */}
        <div className="max-w-md animate-fade-in">
          <div className="icon-tile h-14 w-14">
            <Fingerprint className="h-7 w-7" />
          </div>
          <h2 className="mt-5 text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
            <span className="text-shine">উদ্যোক্তা নেটওয়ার্কে</span>
            <br />স্বাগতম
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground xl:text-base">
            ইউনিয়ন পরিষদের ডিজিটাল সেন্টার, পৌরসভা, সিটি কর্পোরেশনের উদ্যোক্তা, কম্পিউটার দোকান কিংবা ফ্রিল্যান্সার — সবার জন্য একটাই সমাধান।
          </p>

          <ul className="mt-7 space-y-3 text-sm">
            {[
              { icon: <Building2 className="h-4 w-4" />, text: "ভূমিকা অনুযায়ী আলাদা ড্যাশবোর্ড ও ফিচার" },
              { icon: <ShieldCheck className="h-4 w-4" />, text: "এন্ড-টু-এন্ড নিরাপত্তা ও ডেটা সুরক্ষা" },
              { icon: <Zap className="h-4 w-4" />, text: "দ্রুত হিসাব, রিপোর্ট ও আবেদন ট্র্যাকিং" },
            ].map((item, i) => (
              <li key={i} className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
                  {item.icon}
                </span>
                <span className="text-foreground/85">{item.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="text-[11px] text-muted-foreground/70">
          © উদ্যোক্তা নেটওয়ার্ক · নির্মাতা মোঃ মোশিউর রহমান আতিক
        </div>
      </aside>

      {/* RIGHT — Form panel */}
      <main className="relative z-10 flex w-full flex-1 flex-col lg:w-1/2">
        {/* Mobile top bar */}
        <header className="flex items-center justify-between px-5 py-3 lg:hidden">
          <Link to="/" className="group inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/60 px-3 py-1.5 text-xs font-medium text-foreground/80 backdrop-blur transition hover:bg-background/80">
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            হোমে
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/60 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            সক্রিয়
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 pb-6 pt-2 sm:px-6">
          {/* Brand — compact, mobile only */}
          <div className="mb-3 flex flex-col items-center text-center animate-fade-in lg:hidden">
            <div className="icon-tile h-11 w-11 sm:h-12 sm:w-12">
              <Fingerprint className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
          </div>
          <div className="mb-4 w-full text-center lg:text-left">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              <span className="text-shine">
                {mode === "forgot" ? "পাসওয়ার্ড রিসেট" : mode === "signup" ? "অ্যাকাউন্ট তৈরি করুন" : "আবার স্বাগতম"}
              </span>
            </h1>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              {mode === "forgot"
                ? "ফোন বা ইমেইল দিয়ে রিসেট লিংক নিন।"
                : mode === "signup"
                  ? "মাত্র কয়েক সেকেন্ডে শুরু করুন।"
                  : "আপনার অ্যাকাউন্টে প্রবেশ করুন।"}
            </p>
          </div>


        {/* Premium card */}
        <div className="card-premium w-full p-6 sm:p-7 animate-fade-in">
          {/* Tabs */}
          {mode !== "forgot" && (
            <div className="relative mb-5 grid grid-cols-2 rounded-xl border border-border/60 bg-muted/40 p-1">
              <div
                className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-lg bg-gradient-to-br from-primary to-primary/80 shadow-elegant transition-transform duration-300"
                style={{ transform: mode === "signup" ? "translateX(calc(100% + 4px))" : "translateX(0)" }}
              />
              <button type="button" onClick={() => switchMode("login")}
                className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition ${mode === "login" ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                লগইন
              </button>
              <button type="button" onClick={() => switchMode("signup")}
                className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition ${mode === "signup" ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                সাইন-আপ
              </button>
            </div>
          )}

          {/* Login by */}
          {mode === "login" && (
            <div className="mb-4 flex items-center gap-1.5 rounded-lg border border-border/60 bg-muted/40 p-1">
              <SegBtn active={loginBy === "phone"} onClick={() => setLoginBy("phone")} icon={<Phone className="h-3 w-3" />}>ফোন</SegBtn>
              <SegBtn active={loginBy === "email"} onClick={() => setLoginBy("email")} icon={<Mail className="h-3 w-3" />}>ইমেইল</SegBtn>
            </div>
          )}

          <form onSubmit={submit} className="space-y-3.5" noValidate>
            {mode === "signup" && (
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">অ্যাকাউন্টের ধরন</label>
                <div className="grid grid-cols-3 gap-2">
                  <button type="button" onClick={() => setAccountType("udyokta")}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-xs transition ${
                      accountType === "udyokta"
                        ? "border-primary/60 bg-primary/10 text-foreground shadow-elegant"
                        : "border-border/60 bg-muted/30 text-muted-foreground hover:border-border hover:text-foreground"
                    }`}>
                    <Building2 className="h-5 w-5" />
                    <span className="font-semibold">উদ্যোক্তা</span>
                    <span className="text-[10px] text-muted-foreground">UDC/পৌরসভা/সিটি কর্পোরেশন</span>
                  </button>
                  <button type="button" onClick={() => setAccountType("shop")}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-xs transition ${
                      accountType === "shop"
                        ? "border-accent/60 bg-accent/15 text-foreground shadow-elegant"
                        : "border-border/60 bg-muted/30 text-muted-foreground hover:border-border hover:text-foreground"
                    }`}>
                    <Store className="h-5 w-5" />
                    <span className="font-semibold">দোকানদার</span>
                    <span className="text-[10px] text-muted-foreground">কম্পিউটার দোকান</span>
                  </button>
                  <button type="button" onClick={() => setAccountType("freelancer")}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-xs transition ${
                      accountType === "freelancer"
                        ? "border-primary/60 bg-gradient-to-br from-primary/15 to-accent/15 text-foreground shadow-elegant"
                        : "border-border/60 bg-muted/30 text-muted-foreground hover:border-border hover:text-foreground"
                    }`}>
                    <Sparkles className="h-5 w-5" />
                    <span className="font-semibold">ফ্রিল্যান্সার</span>
                    <span className="text-[10px] text-muted-foreground">প্রজেক্ট/ইনভয়েস</span>
                  </button>
                </div>
              </div>
            )}

            {mode === "signup" && (
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-[11px] leading-relaxed text-muted-foreground">
                <span className="font-semibold text-foreground">নোট:</span> অ্যাপ ব্যবহারের জন্য প্রতিদিন একবার <span className="font-semibold text-primary">৳২</span> সার্ভিস চার্জ আপনার ব্যালেন্স থেকে কাটা হবে। সাইন-আপের পর রিচার্জ করে শুরু করুন।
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
              <Field label="রেফারেল কোড (ঐচ্ছিক) — মোবাইল নাম্বার" icon={<Zap className="h-4 w-4" />}>
                <input type="tel" inputMode="numeric" autoComplete="off" value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="রেফারকারীর মোবাইল (যেমন: 01XXXXXXXXX)" maxLength={14}
                  className={inputCls} />
              </Field>
            )}

            {mode !== "forgot" && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">পাসওয়ার্ড</label>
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
                    className="h-12 w-full rounded-xl border border-border/60 bg-background/60 pl-10 pr-11 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition focus:border-primary/50 focus:bg-background focus:ring-2 focus:ring-primary/20" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground" tabIndex={-1}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {capsOn && (
                  <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-warning">
                    <AlertCircle className="h-3 w-3" /> Caps Lock চালু
                  </p>
                )}

                {mode === "signup" && password.length > 0 && (
                  <div className="mt-2.5">
                    <div className="flex gap-1">
                      {[0, 1, 2, 3].map((i) => (
                        <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i < strength ? strengthColors[strength] : "bg-muted"}`} />
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      শক্তি: <span className="font-medium text-foreground">{strengthLabels[strength]}</span>
                    </p>
                  </div>
                )}
              </div>
            )}

            {mode === "login" && (
              <label className="flex cursor-pointer select-none items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 px-3.5 py-2.5 transition hover:border-border">
                <span className="flex items-center gap-2.5">
                  <span className={`relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${rememberMe ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}>
                    {rememberMe && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="text-xs font-medium text-foreground">আমাকে মনে রাখুন</span>
                </span>
                <span className="text-[10px] text-muted-foreground">পরেরবারেও লগইন থাকবে</span>
                <input type="checkbox" className="sr-only" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              </label>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive animate-fade-in">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{error}</span>
              </div>
            )}
            {info && (
              <div className="flex items-start gap-2 rounded-xl border border-success/30 bg-success/10 px-3.5 py-2.5 text-xs text-success animate-fade-in">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{info}</span>
              </div>
            )}

            <button type="submit" disabled={busy}
              className="btn-shine group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold shadow-elegant transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> :
                mode === "forgot" ? <KeyRound className="h-4 w-4" /> :
                mode === "signup" ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
              {busy ? "অপেক্ষা…" :
                mode === "forgot" ? "রিসেট লিংক পাঠান" :
                mode === "signup" ? "অ্যাকাউন্ট তৈরি করুন" : "লগইন করুন"}
              {!busy && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-muted-foreground">
            {mode === "forgot" ? (
              <button onClick={() => switchMode("login")} className="font-medium text-primary hover:underline">
                ← লগইনে ফিরুন
              </button>
            ) : mode === "login" ? (
              <>নতুন এখানে?{" "}
                <button onClick={() => switchMode("signup")} className="font-medium text-primary hover:underline">
                  অ্যাকাউন্ট তৈরি করুন
                </button>
              </>
            ) : (
              <>আগে থেকেই অ্যাকাউন্ট আছে?{" "}
                <button onClick={() => switchMode("login")} className="font-medium text-primary hover:underline">
                  লগইন
                </button>
              </>
            )}
          </div>
        </div>



          {/* Trust badges */}
          <div className="mt-6 flex items-center gap-4 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3 w-3" /> SSL সুরক্ষিত</span>
            <span className="h-3 w-px bg-border" />
            <span className="inline-flex items-center gap-1.5"><Zap className="h-3 w-3" /> দ্রুত ও নির্ভরযোগ্য</span>
          </div>

          <p className="mt-3 text-center text-[10px] text-muted-foreground/70 lg:hidden">
            © উদ্যোক্তা নেটওয়ার্ক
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

