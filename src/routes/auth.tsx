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

  const isSignup = mode === "signup";
  const isForgot = mode === "forgot";

  return (
    <div className="relative flex min-h-[100svh] w-full items-center justify-center overflow-hidden bg-gradient-to-br from-primary/10 via-background to-accent/10 px-3 py-4 text-foreground sm:px-6 sm:py-8">
      {/* Ambient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className="animate-orb absolute -left-32 -top-32 h-[26rem] w-[26rem] rounded-full opacity-40 blur-[110px]"
          style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--primary) 55%, transparent) 0%, transparent 70%)" }}
        />
        <div
          className="animate-orb-rev absolute -bottom-32 -right-32 h-[26rem] w-[26rem] rounded-full opacity-35 blur-[110px]"
          style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--accent) 50%, transparent) 0%, transparent 70%)" }}
        />
      </div>

      {/* Top bar (always visible, small) */}
      <div className="absolute left-3 top-3 z-30 sm:left-5 sm:top-5">
        <Link to="/" className="group inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/70 px-3 py-1.5 text-[11px] font-medium text-foreground/80 backdrop-blur transition hover:bg-background">
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          হোম
        </Link>
      </div>

      {/* Animated card */}
      <div
        className={`auth-card relative w-full max-w-[920px] overflow-hidden rounded-3xl border border-border/50 bg-card/80 shadow-2xl backdrop-blur-xl ${isSignup ? "is-signup" : ""}`}
        style={{ minHeight: "min(640px, 92svh)" }}
      >
        {/* ====== DESKTOP: dual-panel slider ====== */}
        <div className="relative hidden lg:block h-full min-h-[640px]">
          {/* Login form panel — left half by default, slides right when signup */}
          <div className="auth-pane auth-pane-login absolute inset-y-0 left-0 w-1/2 transition-all duration-700 ease-in-out">
            <FormShell title="আবার স্বাগতম" subtitle="অ্যাকাউন্টে প্রবেশ করুন">
              <LoginForm
                loginBy={loginBy} setLoginBy={setLoginBy}
                phone={phone} setPhone={setPhone}
                email={email} setEmail={setEmail}
                password={password} setPassword={setPassword}
                showPassword={showPassword} setShowPassword={setShowPassword}
                capsOn={capsOn} setCapsOn={setCapsOn}
                rememberMe={rememberMe} setRememberMe={setRememberMe}
                phoneValid={phoneValid} emailValid={emailValid}
                busy={busy} error={!isSignup && !isForgot ? error : null} info={!isSignup && !isForgot ? info : null}
                onForgot={() => switchMode("forgot")}
                onSubmit={submit}
                isForgot={isForgot}
              />
            </FormShell>
          </div>

          {/* Signup form panel — right half by default, slides left when signup */}
          <div className="auth-pane auth-pane-signup absolute inset-y-0 right-0 w-1/2 transition-all duration-700 ease-in-out">
            <FormShell title="অ্যাকাউন্ট তৈরি করুন" subtitle="কয়েক সেকেন্ডে শুরু করুন">
              <SignupForm
                accountType={accountType} setAccountType={setAccountType}
                fullName={fullName} setFullName={setFullName}
                phone={phone} setPhone={setPhone}
                email={email} setEmail={setEmail}
                password={password} setPassword={setPassword}
                referralCode={referralCode} setReferralCode={setReferralCode}
                showPassword={showPassword} setShowPassword={setShowPassword}
                capsOn={capsOn} setCapsOn={setCapsOn}
                phoneValid={phoneValid} emailValid={emailValid}
                strength={strength} strengthColors={strengthColors} strengthLabels={strengthLabels}
                busy={busy} error={isSignup ? error : null} info={isSignup ? info : null}
                onSubmit={submit}
              />
            </FormShell>
          </div>

          {/* Sliding overlay — covers half the card, slides between sides */}
          <div className="auth-overlay-wrap pointer-events-none absolute inset-y-0 left-1/2 z-20 w-1/2 overflow-hidden transition-transform duration-700 ease-in-out">
            <div className="auth-overlay relative h-full w-[200%] -translate-x-1/2 bg-gradient-to-br from-primary via-primary to-accent text-primary-foreground transition-transform duration-700 ease-in-out">
              {/* Decorative rings */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-30">
                <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full border border-white/20" />
                <div className="absolute -right-24 -bottom-24 h-96 w-96 rounded-full border border-white/15" />
                <div className="absolute left-1/3 top-1/2 h-40 w-40 rounded-full border border-white/20" />
              </div>

              {/* Overlay-left panel (shown when user is on signup → invite back to login) */}
              <div className="auth-overlay-panel auth-overlay-left pointer-events-auto absolute inset-y-0 left-0 flex w-1/2 flex-col items-center justify-center gap-5 px-10 text-center transition-transform duration-700 ease-in-out">
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15 backdrop-blur">
                  <Fingerprint className="h-7 w-7" />
                </div>
                <h2 className="text-3xl font-bold tracking-tight">আবার স্বাগতম!</h2>
                <p className="max-w-xs text-sm text-primary-foreground/85 leading-relaxed">
                  আপনার অ্যাকাউন্ট আছে? লগইন করে ড্যাশবোর্ডে ফিরে যান।
                </p>
                <button type="button" onClick={() => switchMode("login")}
                  className="group mt-2 inline-flex items-center gap-2 rounded-full border-2 border-white/80 px-7 py-2.5 text-sm font-semibold uppercase tracking-wider transition hover:bg-white hover:text-primary">
                  <LogIn className="h-4 w-4" /> লগইন
                </button>
              </div>

              {/* Overlay-right panel (shown when user is on login → invite to signup) */}
              <div className="auth-overlay-panel auth-overlay-right pointer-events-auto absolute inset-y-0 right-0 flex w-1/2 flex-col items-center justify-center gap-5 px-10 text-center transition-transform duration-700 ease-in-out">
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15 backdrop-blur">
                  <Sparkles className="h-7 w-7" />
                </div>
                <h2 className="text-3xl font-bold tracking-tight">উদ্যোক্তা নেটওয়ার্ক</h2>
                <p className="max-w-xs text-sm text-primary-foreground/85 leading-relaxed">
                  নতুন এখানে? কয়েক সেকেন্ডে অ্যাকাউন্ট তৈরি করে আমাদের সাথে যাত্রা শুরু করুন।
                </p>
                <button type="button" onClick={() => switchMode("signup")}
                  className="group mt-2 inline-flex items-center gap-2 rounded-full border-2 border-white/80 px-7 py-2.5 text-sm font-semibold uppercase tracking-wider transition hover:bg-white hover:text-primary">
                  <UserPlus className="h-4 w-4" /> সাইন-আপ
                </button>
                <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-primary-foreground/80">
                  <li className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> SSL সুরক্ষিত</li>
                  <li className="inline-flex items-center gap-1"><Zap className="h-3 w-3" /> দ্রুত</li>
                  <li className="inline-flex items-center gap-1"><Sparkles className="h-3 w-3" /> স্মার্ট</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* ====== MOBILE / TABLET: tabs ====== */}
        <div className="lg:hidden">
          <div className="flex flex-col">
            {/* Decorative banner */}
            <div className="relative overflow-hidden bg-gradient-to-br from-primary via-primary to-accent px-5 pb-6 pt-12 text-primary-foreground">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full border border-white/20" />
              <div className="pointer-events-none absolute -left-14 -bottom-14 h-44 w-44 rounded-full border border-white/15" />
              <div className="relative">
                <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-white/15 backdrop-blur">
                  <Fingerprint className="h-5 w-5" />
                </div>
                <h1 className="text-xl font-bold tracking-tight">
                  {isForgot ? "পাসওয়ার্ড রিসেট" : isSignup ? "অ্যাকাউন্ট তৈরি করুন" : "আবার স্বাগতম"}
                </h1>
                <p className="mt-1 text-xs text-primary-foreground/85">
                  {isForgot ? "রিসেট লিংক পাঠানো হবে" : isSignup ? "কয়েক সেকেন্ডে শুরু করুন" : "অ্যাকাউন্টে প্রবেশ করুন"}
                </p>
              </div>
            </div>

            <div className="px-4 pb-5 pt-4 sm:px-6">
              {!isForgot && (
                <div className="relative mb-4 grid grid-cols-2 rounded-xl border border-border/60 bg-muted/40 p-1">
                  <div
                    className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-lg bg-gradient-to-br from-primary to-primary/80 shadow-elegant transition-transform duration-300"
                    style={{ transform: isSignup ? "translateX(calc(100% + 4px))" : "translateX(0)" }}
                  />
                  <button type="button" onClick={() => switchMode("login")}
                    className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition ${!isSignup ? "text-primary-foreground" : "text-muted-foreground"}`}>
                    লগইন
                  </button>
                  <button type="button" onClick={() => switchMode("signup")}
                    className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition ${isSignup ? "text-primary-foreground" : "text-muted-foreground"}`}>
                    সাইন-আপ
                  </button>
                </div>
              )}

              {isSignup ? (
                <SignupForm
                  accountType={accountType} setAccountType={setAccountType}
                  fullName={fullName} setFullName={setFullName}
                  phone={phone} setPhone={setPhone}
                  email={email} setEmail={setEmail}
                  password={password} setPassword={setPassword}
                  referralCode={referralCode} setReferralCode={setReferralCode}
                  showPassword={showPassword} setShowPassword={setShowPassword}
                  capsOn={capsOn} setCapsOn={setCapsOn}
                  phoneValid={phoneValid} emailValid={emailValid}
                  strength={strength} strengthColors={strengthColors} strengthLabels={strengthLabels}
                  busy={busy} error={error} info={info}
                  onSubmit={submit}
                />
              ) : (
                <LoginForm
                  loginBy={loginBy} setLoginBy={setLoginBy}
                  phone={phone} setPhone={setPhone}
                  email={email} setEmail={setEmail}
                  password={password} setPassword={setPassword}
                  showPassword={showPassword} setShowPassword={setShowPassword}
                  capsOn={capsOn} setCapsOn={setCapsOn}
                  rememberMe={rememberMe} setRememberMe={setRememberMe}
                  phoneValid={phoneValid} emailValid={emailValid}
                  busy={busy} error={error} info={info}
                  onForgot={() => switchMode("forgot")}
                  onSubmit={submit}
                  isForgot={isForgot}
                />
              )}

              <div className="mt-4 text-center text-xs text-muted-foreground">
                {isForgot ? (
                  <button onClick={() => switchMode("login")} className="font-medium text-primary hover:underline">
                    ← লগইনে ফিরুন
                  </button>
                ) : !isSignup ? (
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
          </div>
        </div>
      </div>

      {/* Slider animation styles */}
      <style>{`
        /* When .is-signup is active, slide everything */
        .auth-card.is-signup .auth-pane-login { transform: translateX(100%); opacity: 0; pointer-events: none; }
        .auth-card.is-signup .auth-pane-signup { transform: translateX(-100%); opacity: 1; pointer-events: auto; z-index: 5; }
        .auth-card .auth-pane-signup { opacity: 0; pointer-events: none; }
        .auth-card .auth-pane-login { opacity: 1; pointer-events: auto; z-index: 5; }

        /* Sliding overlay container moves from right half to left half */
        .auth-card .auth-overlay-wrap { transform: translateX(0); border-radius: 0 1.5rem 1.5rem 0; }
        .auth-card.is-signup .auth-overlay-wrap { transform: translateX(-100%); border-radius: 1.5rem 0 0 1.5rem; }

        /* Inner overlay shifts so the right messaging shows by default */
        .auth-card .auth-overlay { transform: translateX(0); }
        .auth-card.is-signup .auth-overlay { transform: translateX(50%); }

        /* Show/hide the two messages */
        .auth-card .auth-overlay-left { transform: translateX(-20%); opacity: 0; }
        .auth-card .auth-overlay-right { transform: translateX(0); opacity: 1; }
        .auth-card.is-signup .auth-overlay-left { transform: translateX(0); opacity: 1; }
        .auth-card.is-signup .auth-overlay-right { transform: translateX(20%); opacity: 0; }
      `}</style>
    </div>
  );
}

/* ---------- Shared shells & inputs ---------- */

function FormShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col overflow-y-auto px-8 py-10 xl:px-12">
      <div className="mb-5">
        <h2 className="text-2xl font-bold tracking-tight xl:text-[26px]">
          <span className="text-shine">{title}</span>
        </h2>
        <p className="mt-1 text-xs text-muted-foreground xl:text-sm">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

const inputCls = "h-11 w-full rounded-xl border border-border/60 bg-background/60 pl-10 pr-9 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition focus:border-primary/50 focus:bg-background focus:ring-2 focus:ring-primary/20";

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

function PasswordField({
  password, setPassword, showPassword, setShowPassword, capsOn, setCapsOn, isSignup,
}: {
  password: string; setPassword: (v: string) => void;
  showPassword: boolean; setShowPassword: (v: (b: boolean) => boolean) => void;
  capsOn: boolean; setCapsOn: (v: boolean) => void;
  isSignup: boolean;
}) {
  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input type={showPassword ? "text" : "password"} required minLength={6} maxLength={72}
        autoComplete={isSignup ? "new-password" : "current-password"}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        onKeyUp={(e) => setCapsOn(!!e.getModifierState && e.getModifierState("CapsLock"))}
        placeholder="••••••••"
        className="h-11 w-full rounded-xl border border-border/60 bg-background/60 pl-10 pr-11 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition focus:border-primary/50 focus:bg-background focus:ring-2 focus:ring-primary/20" />
      <button type="button" onClick={() => setShowPassword((v) => !v)}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground" tabIndex={-1}>
        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
      {capsOn && (
        <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-warning">
          <AlertCircle className="h-3 w-3" /> Caps Lock চালু
        </p>
      )}
    </div>
  );
}

function SubmitButton({ busy, label, icon }: { busy: boolean; label: string; icon: React.ReactNode }) {
  return (
    <button type="submit" disabled={busy}
      className="btn-shine group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold shadow-elegant transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {busy ? "অপেক্ষা…" : label}
      {!busy && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
    </button>
  );
}

function AlertRow({ error, info }: { error: string | null; info: string | null }) {
  return (
    <>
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
    </>
  );
}

/* ---------- Login form (also handles forgot) ---------- */

function LoginForm(props: {
  loginBy: LoginBy; setLoginBy: (v: LoginBy) => void;
  phone: string; setPhone: (v: string) => void;
  email: string; setEmail: (v: string) => void;
  password: string; setPassword: (v: string) => void;
  showPassword: boolean; setShowPassword: (v: (b: boolean) => boolean) => void;
  capsOn: boolean; setCapsOn: (v: boolean) => void;
  rememberMe: boolean; setRememberMe: (v: boolean) => void;
  phoneValid: boolean; emailValid: boolean;
  busy: boolean; error: string | null; info: string | null;
  onForgot: () => void; onSubmit: (e: React.FormEvent) => void;
  isForgot: boolean;
}) {
  const {
    loginBy, setLoginBy, phone, setPhone, email, setEmail, password, setPassword,
    showPassword, setShowPassword, capsOn, setCapsOn, rememberMe, setRememberMe,
    phoneValid, emailValid, busy, error, info, onForgot, onSubmit, isForgot,
  } = props;

  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      {!isForgot && (
        <div className="mb-1 flex items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
          <SegBtn active={loginBy === "phone"} onClick={() => setLoginBy("phone")} icon={<Phone className="h-3 w-3" />}>ফোন</SegBtn>
          <SegBtn active={loginBy === "email"} onClick={() => setLoginBy("email")} icon={<Mail className="h-3 w-3" />}>ইমেইল</SegBtn>
        </div>
      )}

      {(loginBy === "phone" || isForgot) && (
        <Field label={isForgot ? "ফোন (ঐচ্ছিক)" : "ফোন নাম্বার"} icon={<Phone className="h-4 w-4" />} valid={phone ? phoneValid : undefined}>
          <input type="tel" inputMode="numeric" autoComplete="tel" required={!isForgot}
            value={phone} onChange={(e) => setPhone(e.target.value)}
            placeholder="01XXXXXXXXX" maxLength={14} className={inputCls} />
        </Field>
      )}

      {(loginBy === "email" || isForgot) && (
        <Field label={isForgot ? "ইমেইল (ঐচ্ছিক)" : "ইমেইল"} icon={<Mail className="h-4 w-4" />} valid={email ? emailValid : undefined}>
          <input type="email" autoComplete="email" required={!isForgot}
            value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com" maxLength={255} className={inputCls} />
        </Field>
      )}

      {!isForgot && (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">পাসওয়ার্ড</label>
            <button type="button" onClick={onForgot} className="text-[11px] font-medium text-primary hover:underline">
              ভুলে গেছেন?
            </button>
          </div>
          <PasswordField password={password} setPassword={setPassword}
            showPassword={showPassword} setShowPassword={setShowPassword}
            capsOn={capsOn} setCapsOn={setCapsOn} isSignup={false} />
        </div>
      )}

      {!isForgot && (
        <label className="flex cursor-pointer select-none items-center gap-2.5 py-1">
          <span className={`relative inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${rememberMe ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}>
            {rememberMe && <Check className="h-3 w-3" />}
          </span>
          <span className="text-xs font-medium text-foreground">আমাকে মনে রাখুন</span>
          <input type="checkbox" className="sr-only" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
        </label>
      )}

      <AlertRow error={error} info={info} />

      <SubmitButton
        busy={busy}
        label={isForgot ? "রিসেট লিংক পাঠান" : "লগইন করুন"}
        icon={isForgot ? <KeyRound className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
      />
    </form>
  );
}

/* ---------- Signup form ---------- */

function SignupForm(props: {
  accountType: AccountType; setAccountType: (v: AccountType) => void;
  fullName: string; setFullName: (v: string) => void;
  phone: string; setPhone: (v: string) => void;
  email: string; setEmail: (v: string) => void;
  password: string; setPassword: (v: string) => void;
  referralCode: string; setReferralCode: (v: string) => void;
  showPassword: boolean; setShowPassword: (v: (b: boolean) => boolean) => void;
  capsOn: boolean; setCapsOn: (v: boolean) => void;
  phoneValid: boolean; emailValid: boolean;
  strength: number; strengthColors: string[]; strengthLabels: string[];
  busy: boolean; error: string | null; info: string | null;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const {
    accountType, setAccountType, fullName, setFullName, phone, setPhone, email, setEmail,
    password, setPassword, referralCode, setReferralCode, showPassword, setShowPassword,
    capsOn, setCapsOn, phoneValid, emailValid, strength, strengthColors, strengthLabels,
    busy, error, info, onSubmit,
  } = props;

  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <div>
        <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">অ্যাকাউন্টের ধরন</label>
        <div className="grid grid-cols-3 gap-1.5">
          {([
            { v: "udyokta" as const, i: <Building2 className="h-4 w-4" />, label: "উদ্যোক্তা" },
            { v: "shop" as const, i: <Store className="h-4 w-4" />, label: "দোকানদার" },
            { v: "freelancer" as const, i: <Sparkles className="h-4 w-4" />, label: "ফ্রিল্যান্সার" },
          ]).map((opt) => (
            <button key={opt.v} type="button" onClick={() => setAccountType(opt.v)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2.5 text-[11px] font-semibold transition ${
                accountType === opt.v
                  ? "border-primary/60 bg-primary/10 text-foreground shadow-elegant"
                  : "border-border/60 bg-muted/30 text-muted-foreground hover:border-border hover:text-foreground"
              }`}>
              {opt.i}<span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
        <span className="font-semibold text-foreground">নোট:</span> দৈনিক <span className="font-semibold text-primary">৳২</span> সার্ভিস চার্জ প্রযোজ্য।
      </div>

      <Field label="পুরো নাম" icon={<UserIcon className="h-4 w-4" />}>
        <input type="text" required autoComplete="name" value={fullName}
          onChange={(e) => setFullName(e.target.value)} placeholder="যেমন: রহিম উদ্দিন"
          maxLength={100} className={inputCls} />
      </Field>

      <Field label="ফোন নাম্বার" icon={<Phone className="h-4 w-4" />} valid={phone ? phoneValid : undefined}>
        <input type="tel" inputMode="numeric" autoComplete="tel" required value={phone}
          onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX"
          maxLength={14} className={inputCls} />
      </Field>

      <Field label="ইমেইল (ঐচ্ছিক)" icon={<Mail className="h-4 w-4" />} valid={email ? emailValid : undefined}>
        <input type="email" autoComplete="email" value={email}
          onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
          maxLength={255} className={inputCls} />
      </Field>

      <Field label="রেফারেল কোড (ঐচ্ছিক)" icon={<Zap className="h-4 w-4" />}>
        <input type="tel" inputMode="numeric" autoComplete="off" value={referralCode}
          onChange={(e) => setReferralCode(e.target.value.replace(/\D/g, ""))}
          placeholder="রেফারকারীর মোবাইল" maxLength={14} className={inputCls} />
      </Field>

      <div>
        <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">পাসওয়ার্ড</label>
        <PasswordField password={password} setPassword={setPassword}
          showPassword={showPassword} setShowPassword={setShowPassword}
          capsOn={capsOn} setCapsOn={setCapsOn} isSignup={true} />
        {password.length > 0 && (
          <div className="mt-2">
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

      <AlertRow error={error} info={info} />

      <SubmitButton busy={busy} label="অ্যাকাউন্ট তৈরি করুন" icon={<UserPlus className="h-4 w-4" />} />
    </form>
  );
}
