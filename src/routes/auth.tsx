import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  LogIn, UserPlus, Mail, Lock, Eye, EyeOff, ArrowLeft, Phone, User as UserIcon,
  ShieldCheck, Sparkles, Database, Users, KeyRound, Loader2, CheckCircle2, AlertCircle,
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

// ---------- helpers ----------
const phoneSchema = z
  .string()
  .trim()
  .regex(/^(?:\+?88)?01[3-9]\d{8}$/, { message: "সঠিক বাংলাদেশি মোবাইল নাম্বার দিন (১১ ডিজিট, 01 দিয়ে শুরু)" });

const emailSchema = z.string().trim().email({ message: "সঠিক ইমেইল দিন" }).max(255);
const passwordSchema = z.string().min(6, { message: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে" }).max(72);
const nameSchema = z.string().trim().min(2, { message: "নাম কমপক্ষে ২ অক্ষরের হতে হবে" }).max(100);

/** Normalize to canonical form: 01XXXXXXXXX (11 digits) */
function normalizePhone(p: string) {
  const digits = p.replace(/\D/g, "");
  if (digits.startsWith("8801")) return "0" + digits.slice(2);
  if (digits.startsWith("01")) return digits;
  return digits;
}

/** Synthetic email used to back phone-only accounts in Supabase auth. */
function syntheticEmailForPhone(phone: string) {
  return `${phone}@phone.local`;
}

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
      // ---- FORGOT PASSWORD ----
      if (mode === "forgot") {
        // Forgot uses email (real or synthetic). If phone given, derive synthetic email.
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

      // ---- SIGN UP (phone required, email optional) ----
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
            data: {
              phone: ph,
              real_email: realEmail,
              full_name: nameOk.data,
            },
          },
        });
        if (error) throw error;

        // Auto-confirm is on, so try immediate sign-in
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

      // ---- LOGIN ----
      let authEmail: string;
      if (loginBy === "phone") {
        const ph = normalizePhone(phone);
        const phoneOk = phoneSchema.safeParse(ph);
        if (!phoneOk.success) throw new Error(phoneOk.error.issues[0].message);

        // Try synthetic email first (phone-only accounts)
        authEmail = syntheticEmailForPhone(ph);
        const trial = await supabase.auth.signInWithPassword({ email: authEmail, password: passParsed.data });
        if (trial.error) {
          // Fallback: look up the real auth email by phone (legacy email accounts that linked their phone)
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
        return;
      } else {
        const eOk = emailSchema.safeParse(email);
        if (!eOk.success) throw new Error(eOk.error.issues[0].message);
        const { data, error } = await supabase.auth.signInWithPassword({
          email: eOk.data, password: passParsed.data,
        });
        if (error) throw error;
        await routeByRole(data.user!.id);
        return;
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

  return (
    <div className="-mx-4 -my-6 min-h-[calc(100vh-180px)] sm:-my-10 animate-fade-in">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-border bg-card shadow-elegant md:grid-cols-2">
        {/* Branding panel */}
        <div className="relative hidden overflow-hidden p-8 text-white md:block" style={{ background: "var(--gradient-hero)" }}>
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-black/10 blur-3xl" />
          <div className="relative flex h-full flex-col">
            <Link to="/" className="inline-flex items-center gap-2 text-sm opacity-90 hover:opacity-100">
              <ArrowLeft className="h-4 w-4" /> হোমে ফিরুন
            </Link>
            <div className="mt-10">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" /> তথ্য ব্যবস্থাপনা সিস্টেম
              </div>
              <h2 className="mt-4 text-3xl font-bold leading-tight">
                স্বাগতম! শুধু <br /> ফোন নাম্বার দিয়েই শুরু
              </h2>
              <p className="mt-3 text-sm opacity-90">
                ইমেইল ছাড়াই অ্যাকাউন্ট খুলুন। ইমেইল চাইলে অপশনাল হিসেবে দিতে পারেন।
              </p>
            </div>
            <ul className="mt-8 space-y-3 text-sm">
              <Feature icon={<Phone className="h-4 w-4" />} text="ফোন-ভিত্তিক দ্রুত লগইন" />
              <Feature icon={<ShieldCheck className="h-4 w-4" />} text="নিরাপদ পাসওয়ার্ড সিস্টেম" />
              <Feature icon={<Database className="h-4 w-4" />} text="ক্লাউডে স্থায়ী সংরক্ষণ" />
              <Feature icon={<Users className="h-4 w-4" />} text="দ্রুত সার্চ ও ফিল্টার" />
            </ul>
            <div className="mt-auto pt-8 text-xs opacity-75">© তথ্য ব্যবস্থাপনা সিস্টেম</div>
          </div>
        </div>

        {/* Form panel */}
        <div className="p-6 sm:p-8">
          <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary md:hidden">
            <ArrowLeft className="h-3.5 w-3.5" /> হোম
          </Link>

          <div className="mt-2 flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              {mode === "forgot" ? <KeyRound className="h-5 w-5" /> : mode === "signup" ? <UserPlus className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
            </div>
            <div>
              <h1 className="text-2xl font-bold">
                {mode === "forgot" ? "পাসওয়ার্ড ভুলে গেছেন?" : mode === "signup" ? "নতুন অ্যাকাউন্ট" : "লগইন করুন"}
              </h1>
              <p className="text-xs text-muted-foreground">
                {mode === "forgot" ? "ফোন বা ইমেইল দিন, রিসেট লিংক পাঠানো হবে।"
                  : mode === "signup" ? "ফোন নাম্বার দিয়ে কয়েক সেকেন্ডে শুরু করুন"
                  : "আপনার অ্যাকাউন্টে প্রবেশ করুন"}
              </p>
            </div>
          </div>

          {mode !== "forgot" && (
            <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
              <TabBtn active={mode === "login"} onClick={() => switchMode("login")}>লগইন</TabBtn>
              <TabBtn active={mode === "signup"} onClick={() => switchMode("signup")}>সাইন-আপ</TabBtn>
            </div>
          )}

          {/* Login-by toggle */}
          {mode === "login" && (
            <div className="mt-3 inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
              <button type="button" onClick={() => setLoginBy("phone")}
                className={`flex items-center gap-1 rounded-md px-3 py-1.5 font-medium ${loginBy === "phone" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                <Phone className="h-3 w-3" /> ফোন দিয়ে
              </button>
              <button type="button" onClick={() => setLoginBy("email")}
                className={`flex items-center gap-1 rounded-md px-3 py-1.5 font-medium ${loginBy === "email" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                <Mail className="h-3 w-3" /> ইমেইল দিয়ে
              </button>
            </div>
          )}

          <form onSubmit={submit} className="mt-5 space-y-3" noValidate>
            {/* Full name (signup only) */}
            {mode === "signup" && (
              <Field label="পুরো নাম" icon={<UserIcon className="h-4 w-4" />}>
                <input type="text" required autoComplete="name" value={fullName}
                  onChange={(e) => setFullName(e.target.value)} placeholder="আপনার নাম"
                  maxLength={100} className={inputCls} />
              </Field>
            )}

            {/* Phone — required for signup, used for login when loginBy=phone, optional for forgot */}
            {(mode === "signup" || (mode === "login" && loginBy === "phone") || mode === "forgot") && (
              <Field
                label={mode === "forgot" ? "ফোন নাম্বার (ঐচ্ছিক)" : "ফোন নাম্বার"}
                icon={<Phone className="h-4 w-4" />}
                hint={mode === "signup" ? "উদাহরণ: 01712345678" : undefined}
              >
                <input type="tel" inputMode="numeric" autoComplete="tel"
                  required={mode !== "forgot"} value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX" maxLength={14}
                  className={inputCls} />
              </Field>
            )}

            {/* Email — optional on signup, primary on login(email) and forgot */}
            {(mode === "signup" || (mode === "login" && loginBy === "email") || mode === "forgot") && (
              <Field
                label={mode === "signup" ? "ইমেইল (ঐচ্ছিক)" : mode === "forgot" ? "ইমেইল (ঐচ্ছিক)" : "ইমেইল"}
                icon={<Mail className="h-4 w-4" />}
              >
                <input type="email" autoComplete="email"
                  required={mode === "login" && loginBy === "email"}
                  value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com" maxLength={255}
                  className={inputCls} />
              </Field>
            )}

            {/* Password */}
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
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-10 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted-foreground hover:text-primary" tabIndex={-1}
                    aria-label={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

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

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive animate-fade-in">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{error}</span>
              </div>
            )}
            {info && (
              <div className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success animate-fade-in">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{info}</span>
              </div>
            )}

            <button type="submit" disabled={busy}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-50"
              style={{ background: busy ? undefined : "var(--gradient-primary)" }}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> :
                mode === "forgot" ? <KeyRound className="h-4 w-4" /> :
                mode === "signup" ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
              {busy ? "অপেক্ষা করুন…" :
                mode === "forgot" ? "রিসেট লিংক পাঠান" :
                mode === "signup" ? "অ্যাকাউন্ট তৈরি করুন" : "লগইন"}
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

          <p className="mt-4 text-center text-[11px] text-muted-foreground">অগ্রসর হলে আপনি আমাদের শর্তাবলী মেনে নিচ্ছেন।</p>
        </div>
      </div>
    </div>
  );
}

const inputCls = "h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

function Field({ label, icon, hint, children }: { label: string; icon: React.ReactNode; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span>
        {children}
      </div>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={`rounded-lg py-2 text-xs font-semibold transition-all ${active ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground"}`}>
      {children}
    </button>
  );
}

function Feature({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 backdrop-blur">{icon}</span>
      <span className="opacity-95">{text}</span>
    </li>
  );
}
