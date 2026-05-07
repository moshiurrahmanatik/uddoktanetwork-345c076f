import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  LogIn, UserPlus, Mail, Lock, Eye, EyeOff, ArrowLeft, Phone, User as UserIcon,
  ShieldCheck, Sparkles, Database, Users, KeyRound, Loader2, CheckCircle2, AlertCircle,
  Check,
} from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "লগইন / সাইন-আপ — তথ্য ব্যবস্থাপনা সিস্টেম" },
      { name: "description", content: "ফোন নাম্বার দিয়ে দ্রুত লগইন বা সাইন-আপ করুন।" },
    ],
  }),
  component: AuthPage,
});

type Mode = "login" | "signup" | "forgot";
type LoginBy = "phone" | "email";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^(?:\+?88)?01[3-9]\d{8}$/, { message: "সঠিক বাংলাদেশি মোবাইল নাম্বার দিন (১১ ডিজিট, 01 দিয়ে শুরু)" });
const emailSchema = z.string().trim().email({ message: "সঠিক ইমেইল দিন" }).max(255);
const passwordSchema = z.string().min(6, { message: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে" }).max(72);
const nameSchema = z.string().trim().min(2, { message: "নাম কমপক্ষে ২ অক্ষরের হতে হবে" }).max(100);

function normalizePhone(p: string) {
  const digits = p.replace(/\D/g, "");
  if (digits.startsWith("8801")) return "0" + digits.slice(2);
  if (digits.startsWith("01")) return digits;
  return digits;
}
function syntheticEmailForPhone(phone: string) { return `${phone}@phone.local`; }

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

  const [mode, setMode] = useState<Mode>("login");
  const [loginBy, setLoginBy] = useState<LoginBy>("phone");

  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [capsOn, setCapsOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const routeByRole = async (uid: string) => {
    if (redirectingRef.current) return;
    redirectingRef.current = true;
    const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", uid);
    if (error) { redirectingRef.current = false; throw error; }
    const isAdmin = !!data?.some((r) => r.role === "admin");
    toast.success(isAdmin ? "লগইন সফল — সুপার এডমিন প্যানেলে নিয়ে যাচ্ছি…" : "লগইন সফল — ড্যাশবোর্ডে নিয়ে যাচ্ছি…");
    await navigate({ to: isAdmin ? "/admin" : "/dashboard", replace: true });
  };

  useEffect(() => {
    if (!loading && user) {
      void routeByRole(user.id).catch((err) => {
        redirectingRef.current = false;
        setError(err?.message ?? "লগইনের পর রিডাইরেক্ট করা যায়নি");
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  const friendlyError = (m: string) => {
    if (/Invalid login/i.test(m)) return "ফোন/ইমেইল বা পাসওয়ার্ড ভুল";
    if (/already registered|already exists|duplicate/i.test(m)) return "এই নাম্বার বা ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট আছে";
    if (/rate limit/i.test(m)) return "অনেকবার চেষ্টা হয়েছে, একটু পরে আবার চেষ্টা করুন";
    if (/Email not confirmed/i.test(m)) return "ইমেইল এখনও যাচাই করা হয়নি";
    if (/Password.*(pwned|leaked|compromised)/i.test(m)) return "এই পাসওয়ার্ডটি অনিরাপদ — অন্য একটি দিন";
    return m;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setInfo(null); setBusy(true);
    try {
      if (mode === "forgot") {
        let target = email.trim();
        if (!target && phone.trim()) {
          const ph = normalizePhone(phone);
          phoneSchema.parse(ph);
          target = syntheticEmailForPhone(ph);
        }
        if (!target) throw new Error("ফোন নাম্বার বা ইমেইল দিন");
        const { error } = await supabase.auth.resetPasswordForEmail(target, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setInfo("রিসেট লিংক পাঠানো হয়েছে। ইমেইল না দিলে শুধু ইমেইল-ভিত্তিক অ্যাকাউন্টে কাজ করবে।");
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
          email: authEmail,
          password: passParsed.data,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
            data: { phone: ph, real_email: realEmail, full_name: nameOk.data },
          },
        });
        if (error) throw error;

        const { data: signIn, error: siErr } = await supabase.auth.signInWithPassword({
          email: authEmail, password: passParsed.data,
        });
        if (siErr || !signIn.user) {
          setInfo("অ্যাকাউন্ট তৈরি হয়েছে! এখন লগইন করুন।");
          setMode("login");
          setPassword("");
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
  const strengthLabels = ["খুবই দুর্বল", "দুর্বল", "মোটামুটি", "ভালো", "শক্তিশালী"];
  const strengthColors = ["bg-red-500", "bg-orange-500", "bg-amber-500", "bg-lime-500", "bg-emerald-500"];

  const phoneValid = useMemo(() => phoneSchema.safeParse(normalizePhone(phone)).success, [phone]);
  const emailValid = useMemo(() => (email ? emailSchema.safeParse(email).success : false), [email]);

  const title = mode === "forgot" ? "পাসওয়ার্ড রিসেট" : mode === "signup" ? "অ্যাকাউন্ট তৈরি করুন" : "স্বাগতম";
  const subtitle = mode === "forgot"
    ? "ফোন বা ইমেইল দিন — রিসেট লিংক পাঠানো হবে।"
    : mode === "signup"
    ? "মাত্র কয়েক সেকেন্ডে শুরু করুন।"
    : "আপনার অ্যাকাউন্টে পুনরায় প্রবেশ করুন।";

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      {/* Decorative background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 -right-32 h-[28rem] w-[28rem] rounded-full opacity-30 blur-3xl"
          style={{ background: "var(--gradient-hero, linear-gradient(135deg,#2da55a,#1a7a3f))" }} />
        <div className="absolute -bottom-40 -left-32 h-[28rem] w-[28rem] rounded-full bg-primary/20 opacity-40 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
      </div>

      <div className="mx-auto grid min-h-screen w-full max-w-6xl grid-cols-1 lg:grid-cols-[1.1fr_1fr]">
        {/* Brand panel */}
        <aside className="relative hidden overflow-hidden p-10 text-white lg:flex lg:flex-col"
          style={{ background: "var(--gradient-hero, linear-gradient(135deg,#2da55a 0%,#1a7a3f 100%))" }}>
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-black/20 blur-3xl" />

          <Link to="/" className="relative inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs backdrop-blur transition hover:bg-white/20">
            <ArrowLeft className="h-3.5 w-3.5" /> হোমে ফিরুন
          </Link>

          <div className="relative mt-12">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> তথ্য ব্যবস্থাপনা সিস্টেম
            </div>
            <h2 className="mt-5 text-4xl font-bold leading-tight tracking-tight">
              দ্রুত। নিরাপদ। <br />
              <span className="bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent">
                স্মার্ট অ্যাক্সেস।
              </span>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed opacity-90">
              শুধু ফোন নাম্বার দিয়েই অ্যাকাউন্ট খুলুন বা লগইন করুন। ইমেইল ঐচ্ছিক — কোনো ঝামেলা নেই।
            </p>
          </div>

          <ul className="relative mt-10 space-y-3.5 text-sm">
            <Feature icon={<Phone className="h-4 w-4" />} title="ফোন-ভিত্তিক লগইন" desc="OTP ছাড়াই দ্রুত প্রবেশ" />
            <Feature icon={<ShieldCheck className="h-4 w-4" />} title="ব্যাঙ্ক-গ্রেড নিরাপত্তা" desc="এনক্রিপ্টেড পাসওয়ার্ড স্টোরেজ" />
            <Feature icon={<Database className="h-4 w-4" />} title="ক্লাউডে সংরক্ষণ" desc="যেকোনো ডিভাইস থেকে অ্যাক্সেস" />
            <Feature icon={<Users className="h-4 w-4" />} title="ভূমিকা-ভিত্তিক প্যানেল" desc="ইউজার ও সুপার এডমিন আলাদা" />
          </ul>

          <div className="relative mt-auto flex items-center justify-between pt-10 text-xs opacity-80">
            <span>© তথ্য ব্যবস্থাপনা সিস্টেম</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3 w-3" /> SSL সুরক্ষিত</span>
          </div>
        </aside>

        {/* Form panel */}
        <main className="flex items-center justify-center px-4 py-8 sm:px-8 sm:py-12">
          <div className="w-full max-w-md animate-fade-in">
            {/* Mobile back link */}
            <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-primary lg:hidden">
              <ArrowLeft className="h-3.5 w-3.5" /> হোমে ফিরুন
            </Link>

            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
                {mode === "forgot" ? <KeyRound className="h-5 w-5" /> : mode === "signup" ? <UserPlus className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
                <p className="text-xs text-muted-foreground">{subtitle}</p>
              </div>
            </div>

            {/* Mode tabs */}
            {mode !== "forgot" && (
              <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/50 p-1">
                <TabBtn active={mode === "login"} onClick={() => switchMode("login")}>লগইন</TabBtn>
                <TabBtn active={mode === "signup"} onClick={() => switchMode("signup")}>সাইন-আপ</TabBtn>
              </div>
            )}

            {/* Login by toggle */}
            {mode === "login" && (
              <div className="mb-3 inline-flex rounded-lg border border-border bg-card p-0.5 text-xs shadow-sm">
                <button type="button" onClick={() => setLoginBy("phone")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${loginBy === "phone" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  <Phone className="h-3 w-3" /> ফোন দিয়ে
                </button>
                <button type="button" onClick={() => setLoginBy("email")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${loginBy === "email" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  <Mail className="h-3 w-3" /> ইমেইল দিয়ে
                </button>
              </div>
            )}

            <form onSubmit={submit} className="space-y-3.5" noValidate>
              {mode === "signup" && (
                <Field label="পুরো নাম" icon={<UserIcon className="h-4 w-4" />}>
                  <input type="text" required autoComplete="name" value={fullName}
                    onChange={(e) => setFullName(e.target.value)} placeholder="যেমন: রহিম উদ্দিন"
                    maxLength={100} className={inputCls} />
                </Field>
              )}

              {(mode === "signup" || (mode === "login" && loginBy === "phone") || mode === "forgot") && (
                <Field
                  label={mode === "forgot" ? "ফোন নাম্বার (ঐচ্ছিক)" : "ফোন নাম্বার"}
                  icon={<Phone className="h-4 w-4" />}
                  hint={mode === "signup" ? "উদাহরণ: 01712345678" : undefined}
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
                  label={mode === "signup" || mode === "forgot" ? "ইমেইল (ঐচ্ছিক)" : "ইমেইল"}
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

              {mode !== "forgot" && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground">পাসওয়ার্ড</label>
                    {mode === "login" && (
                      <button type="button" onClick={() => switchMode("forgot")} className="text-xs font-medium text-primary hover:underline">
                        ভুলে গেছেন?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input type={showPassword ? "text" : "password"} required minLength={6} maxLength={72}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyUp={(e) => setCapsOn(e.getModifierState && e.getModifierState("CapsLock"))}
                      placeholder="••••••••"
                      className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-10 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20" />
                    <button type="button" onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted-foreground transition hover:text-primary" tabIndex={-1}
                      aria-label={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}>
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  {capsOn && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-600">
                      <AlertCircle className="h-3 w-3" /> Caps Lock চালু আছে
                    </p>
                  )}

                  {mode === "signup" && password.length > 0 && (
                    <div className="mt-2">
                      <div className="flex gap-1">
                        {[0, 1, 2, 3].map((i) => (
                          <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i < strength ? strengthColors[strength] : "bg-muted"}`} />
                        ))}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        পাসওয়ার্ড শক্তি: <span className="font-medium">{strengthLabels[strength]}</span>
                      </p>
                    </div>
                  )}
                </div>
              )}

              {mode === "login" && (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-input text-primary focus:ring-primary/30" />
                  আমাকে মনে রাখুন
                </label>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive animate-fade-in">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{error}</span>
                </div>
              )}
              {info && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-700 dark:text-emerald-400 animate-fade-in">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{info}</span>
                </div>
              )}

              <button type="submit" disabled={busy}
                className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-primary-foreground shadow-card transition-all hover:shadow-lg active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                style={{ background: "var(--gradient-primary, linear-gradient(135deg,#2da55a,#1a7a3f))" }}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> :
                  mode === "forgot" ? <KeyRound className="h-4 w-4" /> :
                  mode === "signup" ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                {busy ? "অপেক্ষা করুন…" :
                  mode === "forgot" ? "রিসেট লিংক পাঠান" :
                  mode === "signup" ? "অ্যাকাউন্ট তৈরি করুন" : "লগইন করুন"}
              </button>
            </form>

            <div className="mt-5 text-center text-xs text-muted-foreground">
              {mode === "forgot" ? (
                <button onClick={() => switchMode("login")} className="font-medium text-primary hover:underline">লগইন পেজে ফিরুন</button>
              ) : mode === "login" ? (
                <>নতুন এখানে?{" "}<button onClick={() => switchMode("signup")} className="font-medium text-primary hover:underline">অ্যাকাউন্ট তৈরি করুন</button></>
              ) : (
                <>আগে থেকেই অ্যাকাউন্ট আছে?{" "}<button onClick={() => switchMode("login")} className="font-medium text-primary hover:underline">লগইন</button></>
              )}
            </div>

            <div className="mt-6 flex items-center justify-center gap-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> সুরক্ষিত</span>
              <span className="h-3 w-px bg-border" />
              <span>অগ্রসর হলে শর্তাবলী মেনে নিচ্ছেন</span>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

const inputCls = "h-11 w-full rounded-lg border border-input bg-background pl-9 pr-9 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

function Field({
  label, icon, hint, valid, children,
}: { label: string; icon: React.ReactNode; hint?: string; valid?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span>
        {children}
        {valid !== undefined && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
            {valid
              ? <Check className="h-4 w-4 text-emerald-500" />
              : <AlertCircle className="h-4 w-4 text-amber-500" />}
          </span>
        )}
      </div>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={`rounded-lg py-2 text-xs font-semibold transition-all ${active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
      {children}
    </button>
  );
}

function Feature({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20 backdrop-blur">{icon}</span>
      <div>
        <div className="text-sm font-medium">{title}</div>
        <div className="text-xs opacity-80">{desc}</div>
      </div>
    </li>
  );
}
