import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Home, BabyIcon, Users, Settings, LayoutDashboard, ShieldCheck, LogIn, LogOut, Sun, Moon, Upload, HelpCircle, HandHeart, User as UserIcon, Landmark, FileText, IdCard, ClipboardList, Mic, MicOff, Briefcase, Store, Clock, DollarSign } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useTheme } from "@/hooks/use-theme";
import { useAuth, signOut } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { supabase } from "@/integrations/supabase/client";
import { normalizeText } from "@/lib/fuzzy-match";

type CustomerHit = { id: string; name: string; phone: string | null; nid: string | null };
type BirthHit = { id: string; name: string | null; brn: string | null; father_name: string | null };
type VoterHit = { id: string; name: string | null; nid: string | null; father_name: string | null };
type TaxHit = { id: string; taxpayer_name: string | null; holding_no: string | null; mobile: string | null };
type AppHit = { id: string; applicant_name: string; applicant_phone: string | null; applicant_nid: string | null; app_type: string; tracking_no: string | null; status: string };

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState<CustomerHit[]>([]);
  const [births, setBirths] = useState<BirthHit[]>([]);
  const [voters, setVoters] = useState<VoterHit[]>([]);
  const [taxes, setTaxes] = useState<TaxHit[]>([]);
  const [apps, setApps] = useState<AppHit[]>([]);
  const navigate = useNavigate();
  const { toggle: toggleTheme, theme } = useTheme();
  const { user } = useAuth();
  const { isAdmin } = useProfile();

  // Load data sources when palette opens
  useEffect(() => {
    if (!open || !user) return;
    (async () => {
      const [c, b, v, t, a] = await Promise.all([
        supabase.from("customers").select("id,name,phone,nid").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
        supabase.from("birth_records").select("id,name,brn,father_name").limit(500),
        supabase.from("voter_records").select("id,name,nid,father_name").limit(500),
        supabase.from("tax_records").select("id,taxpayer_name,holding_no,mobile").limit(500),
        supabase.from("applications").select("id,applicant_name,applicant_phone,applicant_nid,app_type,tracking_no,status").order("created_at", { ascending: false }).limit(300),
      ]);
      setCustomers((c.data ?? []) as CustomerHit[]);
      setBirths((b.data ?? []) as BirthHit[]);
      setVoters((v.data ?? []) as VoterHit[]);
      setTaxes((t.data ?? []) as TaxHit[]);
      setApps((a.data ?? []) as AppHit[]);
    })();
  }, [open, user]);


  useEffect(() => {
    let lastG = 0;
    const handler = (e: KeyboardEvent) => {
      // Ctrl/Cmd+K opens palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      // Skip shortcuts when typing
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;

      // G + X sequence shortcuts
      if (e.key.toLowerCase() === "g") {
        lastG = Date.now();
        return;
      }
      if (Date.now() - lastG < 800) {
        const k = e.key.toLowerCase();
        if (k === "b") { e.preventDefault(); navigate({ to: "/birth" }); lastG = 0; }
        else if (k === "v") { e.preventDefault(); navigate({ to: "/voters" }); lastG = 0; }
        else if (k === "h") { e.preventDefault(); navigate({ to: "/" }); lastG = 0; }
        else if (k === "s") { e.preventDefault(); navigate({ to: "/settings" }); lastG = 0; }
        else if (k === "d") { e.preventDefault(); navigate({ to: "/dashboard" }); lastG = 0; }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [navigate]);

  const go = (to: string) => () => { setOpen(false); navigate({ to }); };

  // Filter customers by name/phone/NID
  const q = normalizeText(query);
  const qDigits = query.replace(/\D/g, "");
  const customerHits = (q || qDigits) ? customers.filter((c) => {
    if (qDigits) {
      if ((c.phone || "").replace(/\D/g, "").includes(qDigits)) return true;
      if ((c.nid || "").replace(/\D/g, "").includes(qDigits)) return true;
    }
    if (q && normalizeText(c.name).includes(q)) return true;
    return false;
  }).slice(0, 6) : [];

  const birthHits = (q || qDigits) ? births.filter((r) => {
    if (qDigits && (r.brn || "").replace(/\D/g, "").includes(qDigits)) return true;
    if (q && (normalizeText(r.name || "").includes(q) || normalizeText(r.father_name || "").includes(q))) return true;
    return false;
  }).slice(0, 5) : [];

  const voterHits = (q || qDigits) ? voters.filter((r) => {
    if (qDigits && (r.nid || "").replace(/\D/g, "").includes(qDigits)) return true;
    if (q && (normalizeText(r.name || "").includes(q) || normalizeText(r.father_name || "").includes(q))) return true;
    return false;
  }).slice(0, 5) : [];

  const taxHits = (q || qDigits) ? taxes.filter((r) => {
    if (qDigits) {
      if ((r.mobile || "").replace(/\D/g, "").includes(qDigits)) return true;
      if ((r.holding_no || "").replace(/\D/g, "").includes(qDigits)) return true;
    }
    if (q && normalizeText(r.taxpayer_name || "").includes(q)) return true;
    return false;
  }).slice(0, 5) : [];

  const appHits = (q || qDigits) ? apps.filter((r) => {
    if (qDigits) {
      if ((r.applicant_phone || "").replace(/\D/g, "").includes(qDigits)) return true;
      if ((r.applicant_nid || "").replace(/\D/g, "").includes(qDigits)) return true;
      if ((r.tracking_no || "").replace(/\D/g, "").includes(qDigits)) return true;
    }
    if (q && (normalizeText(r.applicant_name).includes(q) || normalizeText(r.app_type).includes(q))) return true;
    return false;
  }).slice(0, 5) : [];

  // Voice search (Web Speech API, বাংলা bn-BD)
  const recogRef = useRef<any>(null);
  const [listening, setListening] = useState(false);
  const SpeechRecognition = typeof window !== "undefined"
    ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
    : null;

  const toggleVoice = () => {
    if (!SpeechRecognition) {
      alert("আপনার ব্রাউজার ভয়েস সার্চ সমর্থন করে না। Chrome/Edge ব্যবহার করুন।");
      return;
    }
    if (listening) {
      recogRef.current?.stop();
      return;
    }
    const r = new SpeechRecognition();
    r.lang = "bn-BD";
    r.interimResults = true;
    r.continuous = false;
    r.onstart = () => setListening(true);
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    r.onresult = (e: any) => {
      let txt = "";
      for (let i = e.resultIndex; i < e.results.length; i++) txt += e.results[i][0].transcript;
      setQuery(txt);
    };
    recogRef.current = r;
    try { r.start(); } catch {}
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <div className="relative flex items-center">
        <CommandInput
          placeholder="গ্রাহক, জন্ম, ভোটার, ট্যাক্স, পেজ খুঁজুন..."
          value={query}
          onValueChange={setQuery}
          className="pr-12"
        />
        <button
          type="button"
          onClick={toggleVoice}
          aria-label={listening ? "ভয়েস বন্ধ" : "বাংলা ভয়েস সার্চ"}
          className={`absolute right-2 flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
            listening ? "bg-destructive/15 text-destructive animate-pulse" : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
      </div>
      <CommandList>
        <CommandEmpty>কিছু পাওয়া যায়নি।</CommandEmpty>
        {qDigits.length >= 10 && (
          <CommandGroup heading="নাগরিক প্রোফাইল">
            <CommandItem
              value={`citizen-${qDigits}`}
              onSelect={() => { setOpen(false); setQuery(""); navigate({ to: "/citizen/$nid", params: { nid: qDigits } }); }}
            >
              <IdCard />
              <span className="flex-1 truncate">NID দিয়ে ইউনিফাইড প্রোফাইল দেখুন</span>
              <span className="text-xs text-muted-foreground font-mono">{qDigits}</span>
            </CommandItem>
          </CommandGroup>
        )}
        {customerHits.length > 0 && (
          <>
            <CommandGroup heading="গ্রাহক">
              {customerHits.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`customer-${c.id} ${c.name} ${c.phone ?? ""} ${c.nid ?? ""}`}
                  onSelect={() => { setOpen(false); setQuery(""); navigate({ to: "/customer/$customerId", params: { customerId: c.id } }); }}
                >
                  <UserIcon />
                  <span className="flex-1 truncate">{c.name}</span>
                  <span className="text-xs text-muted-foreground truncate">
                    {c.phone || c.nid || ""}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}
        {birthHits.length > 0 && (
          <>
            <CommandGroup heading="জন্ম নিবন্ধন">
              {birthHits.map((r) => (
                <CommandItem
                  key={r.id}
                  value={`birth-${r.id} ${r.name ?? ""} ${r.brn ?? ""} ${r.father_name ?? ""}`}
                  onSelect={() => { setOpen(false); setQuery(""); navigate({ to: "/birth" }); }}
                >
                  <BabyIcon />
                  <span className="flex-1 truncate">{r.name || "—"}</span>
                  <span className="text-xs text-muted-foreground truncate">{r.brn || r.father_name || ""}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}
        {voterHits.length > 0 && (
          <>
            <CommandGroup heading="ভোটার">
              {voterHits.map((r) => (
                <CommandItem
                  key={r.id}
                  value={`voter-${r.id} ${r.name ?? ""} ${r.nid ?? ""} ${r.father_name ?? ""}`}
                  onSelect={() => {
                    setOpen(false); setQuery("");
                    if (r.nid) navigate({ to: "/citizen/$nid", params: { nid: r.nid } });
                    else navigate({ to: "/voters" });
                  }}
                >
                  <Users />
                  <span className="flex-1 truncate">{r.name || "—"}</span>
                  <span className="text-xs text-muted-foreground truncate">{r.nid || r.father_name || ""}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}
        {taxHits.length > 0 && (
          <>
            <CommandGroup heading="ট্যাক্স">
              {taxHits.map((r) => (
                <CommandItem
                  key={r.id}
                  value={`tax-${r.id} ${r.taxpayer_name ?? ""} ${r.holding_no ?? ""} ${r.mobile ?? ""}`}
                  onSelect={() => { setOpen(false); setQuery(""); navigate({ to: "/tax" }); }}
                >
                  <Landmark />
                  <span className="flex-1 truncate">{r.taxpayer_name || "—"}</span>
                  <span className="text-xs text-muted-foreground truncate">
                    {r.holding_no ? `হোল্ডিং ${r.holding_no}` : r.mobile || ""}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}
        {appHits.length > 0 && (
          <>
            <CommandGroup heading="আবেদন">
              {appHits.map((r) => (
                <CommandItem
                  key={r.id}
                  value={`app-${r.id} ${r.applicant_name} ${r.app_type} ${r.tracking_no ?? ""} ${r.applicant_phone ?? ""} ${r.applicant_nid ?? ""}`}
                  onSelect={() => { setOpen(false); setQuery(""); navigate({ to: "/applications" }); }}
                >
                  <ClipboardList />
                  <span className="flex-1 truncate">{r.applicant_name}</span>
                  <span className="text-xs text-muted-foreground truncate">
                    {r.app_type}{r.tracking_no ? ` · ${r.tracking_no}` : ""}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}
        <CommandGroup heading="নেভিগেশন">
          <CommandItem onSelect={go("/")}>
            <Home /> হোম <CommandShortcut>G H</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={go("/customers")}>
            <UserIcon /> গ্রাহক CRM
          </CommandItem>
          <CommandItem onSelect={go("/birth")}>
            <BabyIcon /> জন্ম নিবন্ধন <CommandShortcut>G B</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={go("/voters")}>
            <Users /> ভোটার তালিকা <CommandShortcut>G V</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={go("/tax")}>
            <Landmark /> ট্যাক্স ব্যবস্থাপনা
          </CommandItem>
          <CommandItem onSelect={go("/reports")}>
            <FileText /> রিপোর্ট
          </CommandItem>
          <CommandItem onSelect={go("/vgf")}>
            <HandHeart /> ভি.জি.এফ কর্মসূচি
          </CommandItem>
          <CommandItem onSelect={go("/upload")}>
            <Upload /> আপলোড
          </CommandItem>
          <CommandItem onSelect={go("/help")}>
            <HelpCircle /> সহায়তা গাইড
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="দোকান">
          <CommandItem onSelect={go("/dashboard")}>
            <Store /> দোকান ড্যাশবোর্ড
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="ফ্রিল্যান্সার">
          <CommandItem onSelect={go("/freelancer")}>
            <Briefcase /> ফ্রিল্যান্সার ড্যাশবোর্ড
          </CommandItem>
          <CommandItem onSelect={go("/freelancer/projects")}>
            <Briefcase /> প্রজেক্ট
          </CommandItem>
          <CommandItem onSelect={go("/freelancer/clients")}>
            <Users /> ক্লায়েন্ট
          </CommandItem>
          <CommandItem onSelect={go("/freelancer/invoices")}>
            <DollarSign /> ইনভয়েস
          </CommandItem>
          <CommandItem onSelect={go("/freelancer/time")}>
            <Clock /> টাইম ট্র্যাকিং
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="অ্যাকাউন্ট">
          {user && !isAdmin && (
            <CommandItem onSelect={go("/workspace")}>
              <LayoutDashboard /> আমার ওয়ার্কস্পেস <CommandShortcut>G D</CommandShortcut>
            </CommandItem>
          )}
          {isAdmin && (
            <CommandItem onSelect={go("/admin")}>
              <ShieldCheck /> সুপার এডমিন
            </CommandItem>
          )}
          <CommandItem onSelect={go("/settings")}>
            <Settings /> সেটিংস <CommandShortcut>G S</CommandShortcut>
          </CommandItem>
          {user ? (
            <CommandItem onSelect={() => { setOpen(false); signOut(); }}>
              <LogOut /> লগআউট
            </CommandItem>
          ) : (
            <CommandItem onSelect={go("/auth")}>
              <LogIn /> লগইন
            </CommandItem>
          )}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="থিম">
          <CommandItem onSelect={() => { toggleTheme(); setOpen(false); }}>
            {theme === "dark" ? <Sun /> : <Moon />}
            {theme === "dark" ? "লাইট মোড" : "ডার্ক মোড"} এ স্যুইচ
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
