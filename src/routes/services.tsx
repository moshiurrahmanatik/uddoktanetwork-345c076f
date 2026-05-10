import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Search, Star, ExternalLink, Globe, IdCard, BabyIcon, Plane, Landmark,
  Receipt, ShieldCheck, GraduationCap, HeartPulse, Zap, Briefcase,
  Building2, Scale, Sprout, Truck, Phone, X, HandHeart,
} from "lucide-react";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "সরকারি সেবা — দ্রুত এক্সেস | UDC Management" },
      { name: "description", content: "বাংলাদেশের সকল সরকারি সেবা — NID, জন্ম নিবন্ধন, পাসপোর্ট, ভূমি, ট্যাক্স, পুলিশ, শিক্ষা, স্বাস্থ্য, ইউটিলিটি বিল — এক ক্লিকে এক্সেস।" },
    ],
  }),
  component: ServicesPage,
});

type Service = {
  name: string;
  desc: string;
  url: string;
  tags?: string[];
};

type Category = {
  id: string;
  title: string;
  icon: any;
  color: string;
  services: Service[];
};

const CATEGORIES: Category[] = [
  {
    id: "nid",
    title: "জাতীয় পরিচয়পত্র (NID)",
    icon: IdCard,
    color: "from-blue-500 to-blue-600",
    services: [
      { name: "NID অনলাইন পোর্টাল", desc: "NID যাচাই, সংশোধন, ডাউনলোড", url: "https://services.nidw.gov.bd/", tags: ["nid","পরিচয়পত্র"] },
      { name: "নতুন ভোটার নিবন্ধন", desc: "নতুন ভোটার আবেদন", url: "https://services.nidw.gov.bd/new-voter", tags: ["voter","নিবন্ধন"] },
      { name: "NID সংশোধন আবেদন", desc: "নাম/তথ্য সংশোধন", url: "https://services.nidw.gov.bd/nid-pub/", tags: ["সংশোধন"] },
      { name: "স্মার্ট NID স্ট্যাটাস", desc: "স্মার্ট কার্ড বিতরণ চেক", url: "https://services.nidw.gov.bd/voter-area", tags: ["smart card"] },
      { name: "ভোটার এলাকা পরিবর্তন", desc: "ঠিকানা/এলাকা স্থানান্তর", url: "https://services.nidw.gov.bd/voter-area", tags: [] },
    ],
  },
  {
    id: "birth",
    title: "জন্ম ও মৃত্যু নিবন্ধন",
    icon: BabyIcon,
    color: "from-pink-500 to-rose-600",
    services: [
      { name: "BDRIS — জন্ম নিবন্ধন", desc: "অনলাইন আবেদন ও যাচাই", url: "https://bdris.gov.bd/", tags: ["birth"] },
      { name: "জন্ম সনদ যাচাই", desc: "Birth Registration Verification", url: "https://everify.bdris.gov.bd/", tags: ["verify"] },
      { name: "জন্ম নিবন্ধন সংশোধন", desc: "তথ্য সংশোধন আবেদন", url: "https://bdris.gov.bd/br/correction", tags: ["correction"] },
      { name: "মৃত্যু নিবন্ধন", desc: "Death Registration", url: "https://bdris.gov.bd/dr/application", tags: ["death"] },
      { name: "মৃত্যু সনদ যাচাই", desc: "Death Certificate Verification", url: "https://everify.bdris.gov.bd/", tags: [] },
    ],
  },
  {
    id: "passport",
    title: "পাসপোর্ট ও ভিসা",
    icon: Plane,
    color: "from-indigo-500 to-purple-600",
    services: [
      { name: "ই-পাসপোর্ট আবেদন", desc: "E-Passport অনলাইন আবেদন", url: "https://www.epassport.gov.bd/", tags: ["passport"] },
      { name: "পাসপোর্ট স্ট্যাটাস", desc: "Application Status Check", url: "https://www.epassport.gov.bd/authorization/application-status", tags: [] },
      { name: "পুরাতন MRP স্ট্যাটাস", desc: "Machine Readable Passport", url: "http://www.passport.gov.bd/OnlineStatus.aspx", tags: ["mrp"] },
      { name: "ভিসা যাচাই", desc: "Bangladesh Visa Verification", url: "https://visa.gov.bd/", tags: ["visa"] },
    ],
  },
  {
    id: "land",
    title: "ভূমি ও খতিয়ান",
    icon: Landmark,
    color: "from-amber-500 to-orange-600",
    services: [
      { name: "ভূমি সেবা পোর্টাল", desc: "Land.gov.bd — মূল পোর্টাল", url: "https://land.gov.bd/", tags: ["land","ভূমি"] },
      { name: "অনলাইন খতিয়ান", desc: "ই-পর্চা / খতিয়ান উত্তোলন", url: "https://eporcha.gov.bd/", tags: ["khatian","পর্চা"] },
      { name: "ভূমি উন্নয়ন কর", desc: "অনলাইন কর পরিশোধ", url: "https://ldtax.gov.bd/", tags: ["tax","খাজনা"] },
      { name: "নামজারি (মিউটেশন)", desc: "অনলাইন আবেদন", url: "https://mutation.land.gov.bd/", tags: ["mutation","নামজারি"] },
      { name: "মৌজা ম্যাপ", desc: "RS/CS/BS ম্যাপ", url: "https://land.gov.bd/", tags: [] },
      { name: "ভূমি অভিযোগ", desc: "ভূমি সংক্রান্ত অভিযোগ", url: "https://complain.land.gov.bd/", tags: ["complaint"] },
    ],
  },
  {
    id: "tax",
    title: "কর ও রাজস্ব (NBR)",
    icon: Receipt,
    color: "from-emerald-500 to-teal-600",
    services: [
      { name: "e-TIN নিবন্ধন", desc: "নতুন TIN আবেদন", url: "https://secure.incometax.gov.bd/", tags: ["tin"] },
      { name: "আয়কর রিটার্ন", desc: "e-Return Filing", url: "https://etaxnbr.gov.bd/", tags: ["return"] },
      { name: "NBR — মূল পোর্টাল", desc: "জাতীয় রাজস্ব বোর্ড", url: "https://nbr.gov.bd/", tags: [] },
      { name: "VAT অনলাইন", desc: "মূসক / VAT সিস্টেম", url: "https://vat.gov.bd/", tags: ["vat","মূসক"] },
      { name: "BIN নিবন্ধন", desc: "Business Identification", url: "https://vat.gov.bd/", tags: ["bin"] },
      { name: "কাস্টমস", desc: "Bangladesh Customs", url: "https://customs.gov.bd/", tags: [] },
    ],
  },
  {
    id: "police",
    title: "পুলিশ ও আইনি সেবা",
    icon: ShieldCheck,
    color: "from-red-500 to-rose-600",
    services: [
      { name: "পুলিশ ক্লিয়ারেন্স", desc: "Police Clearance Certificate", url: "https://pcc.police.gov.bd/", tags: ["pcc"] },
      { name: "অনলাইন GD", desc: "সাধারণ ডায়েরি দাখিল", url: "https://gd.police.gov.bd/", tags: ["gd"] },
      { name: "৯৯৯ — জরুরি সেবা", desc: "National Emergency", url: "https://999.gov.bd/", tags: ["emergency"] },
      { name: "ট্রাফিক ই-প্রসিকিউশন", desc: "মামলা চেক ও জরিমানা", url: "https://prosecution.dmp.gov.bd/", tags: ["traffic"] },
      { name: "সুপ্রিম কোর্ট", desc: "Supreme Court of Bangladesh", url: "https://www.supremecourt.gov.bd/", tags: [] },
      { name: "আইন মন্ত্রণালয়", desc: "Ministry of Law", url: "https://lawjusticediv.gov.bd/", tags: [] },
    ],
  },
  {
    id: "edu",
    title: "শিক্ষা",
    icon: GraduationCap,
    color: "from-cyan-500 to-blue-600",
    services: [
      { name: "শিক্ষা বোর্ড রেজাল্ট", desc: "SSC, HSC, JSC ফলাফল", url: "https://eboardresults.com/", tags: ["result"] },
      { name: "শিক্ষা মন্ত্রণালয়", desc: "Ministry of Education", url: "https://moedu.gov.bd/", tags: [] },
      { name: "মাধ্যমিক ভর্তি (GSA)", desc: "Govt School Admission", url: "https://gsa.teletalk.com.bd/", tags: ["admission"] },
      { name: "একাদশ ভর্তি (XI Class)", desc: "HSC Admission", url: "https://xiclassadmission.gov.bd/", tags: [] },
      { name: "UGC", desc: "University Grants Commission", url: "https://ugc.gov.bd/", tags: [] },
      { name: "শিক্ষাবৃত্তি (PMEAT)", desc: "প্রধানমন্ত্রীর শিক্ষাবৃত্তি", url: "https://pmeat.gov.bd/", tags: ["scholarship"] },
      { name: "NTRCA", desc: "শিক্ষক নিবন্ধন", url: "https://ntrca.gov.bd/", tags: ["teacher"] },
    ],
  },
  {
    id: "health",
    title: "স্বাস্থ্য সেবা",
    icon: HeartPulse,
    color: "from-rose-500 to-pink-600",
    services: [
      { name: "সুরক্ষা — ভ্যাকসিন", desc: "টিকা নিবন্ধন ও সনদ", url: "https://surokkha.gov.bd/", tags: ["vaccine","টিকা"] },
      { name: "স্বাস্থ্য মন্ত্রণালয়", desc: "MOHFW", url: "https://mohfw.gov.bd/", tags: [] },
      { name: "DGHS", desc: "Directorate General of Health", url: "https://www.dghs.gov.bd/", tags: [] },
      { name: "১৬২৬৩ — স্বাস্থ্য বাতায়ন", desc: "Health Hotline", url: "https://shasthovaton.dghs.gov.bd/", tags: ["hotline"] },
      { name: "BMDC", desc: "ডাক্তার নিবন্ধন যাচাই", url: "https://bmdc.org.bd/", tags: ["doctor"] },
    ],
  },
  {
    id: "utility",
    title: "ইউটিলিটি বিল",
    icon: Zap,
    color: "from-yellow-500 to-amber-600",
    services: [
      { name: "বিদ্যুৎ বিল (DPDC)", desc: "ঢাকা পাওয়ার ডিস্ট্রিবিউশন", url: "https://www.dpdc.org.bd/", tags: ["electricity"] },
      { name: "বিদ্যুৎ বিল (DESCO)", desc: "ঢাকা ইলেকট্রিক সাপ্লাই", url: "https://www.desco.org.bd/", tags: ["electricity"] },
      { name: "পল্লী বিদ্যুৎ (REB)", desc: "BREB Bill Pay", url: "https://www.rebpbs.com/", tags: ["palli bidyut"] },
      { name: "WASA বিল (ঢাকা)", desc: "পানির বিল", url: "https://dwasa.org.bd/", tags: ["water"] },
      { name: "তিতাস গ্যাস", desc: "Titas Gas Bill", url: "https://titasgas.org.bd/", tags: ["gas"] },
      { name: "BTCL বিল", desc: "টেলিফোন বিল", url: "https://btcl.com.bd/", tags: ["telephone"] },
    ],
  },
  {
    id: "job",
    title: "চাকরি ও কর্মসংস্থান",
    icon: Briefcase,
    color: "from-violet-500 to-purple-600",
    services: [
      { name: "BPSC — সরকারি চাকরি", desc: "BCS ও সরকারি নিয়োগ", url: "https://bpsc.gov.bd/", tags: ["bcs","job"] },
      { name: "Teletalk Jobs", desc: "সরকারি চাকরির আবেদন", url: "https://alljobs.teletalk.com.bd/", tags: ["alljobs"] },
      { name: "BMET — বিদেশগামী", desc: "Bureau of Manpower", url: "https://www.bmet.gov.bd/", tags: ["overseas"] },
      { name: "প্রবাসী কল্যাণ", desc: "Wage Earners Welfare", url: "https://probashi.gov.bd/", tags: [] },
      { name: "DYD — যুব উন্নয়ন", desc: "প্রশিক্ষণ ও ঋণ", url: "http://www.dyd.gov.bd/", tags: ["youth"] },
    ],
  },
  {
    id: "business",
    title: "ব্যবসা ও বাণিজ্য",
    icon: Building2,
    color: "from-slate-500 to-slate-700",
    services: [
      { name: "ট্রেড লাইসেন্স", desc: "ইউনিয়ন/পৌর/সিটি কর্পো", url: "https://services.lgd.gov.bd/", tags: ["trade"] },
      { name: "RJSC — কোম্পানি নিবন্ধন", desc: "Registrar of Joint Stock", url: "https://app.roc.gov.bd/", tags: ["company"] },
      { name: "BIDA — বিনিয়োগ", desc: "One Stop Service", url: "https://bidaquickserv.org/", tags: ["invest"] },
      { name: "EPB — রপ্তানি", desc: "Export Promotion Bureau", url: "https://epb.gov.bd/", tags: ["export"] },
      { name: "DPDT — পেটেন্ট/ট্রেডমার্ক", desc: "Patent & Trademark", url: "https://dpdt.gov.bd/", tags: ["trademark"] },
    ],
  },
  {
    id: "law",
    title: "বিচার ও মামলা",
    icon: Scale,
    color: "from-stone-500 to-stone-700",
    services: [
      { name: "মামলার তথ্য", desc: "অনলাইন কজলিস্ট/মামলা", url: "https://causelist.judiciary.gov.bd/", tags: ["case"] },
      { name: "সুপ্রিম কোর্ট কজলিস্ট", desc: "Supreme Court Cause List", url: "https://www.supremecourt.gov.bd/", tags: [] },
      { name: "আইনি সহায়তা", desc: "Legal Aid Services", url: "https://nlaso.gov.bd/", tags: ["legal aid"] },
    ],
  },
  {
    id: "agri",
    title: "কৃষি ও মৎস্য",
    icon: Sprout,
    color: "from-lime-500 to-green-600",
    services: [
      { name: "কৃষি মন্ত্রণালয়", desc: "Ministry of Agriculture", url: "https://moa.gov.bd/", tags: [] },
      { name: "DAE — কৃষি সম্প্রসারণ", desc: "Department of Agri Extension", url: "http://dae.gov.bd/", tags: [] },
      { name: "কৃষক বাতায়ন", desc: "Krishoker Janala", url: "https://krishokbatayon.gov.bd/", tags: [] },
      { name: "মৎস্য অধিদপ্তর", desc: "Department of Fisheries", url: "http://www.fisheries.gov.bd/", tags: [] },
      { name: "প্রাণিসম্পদ", desc: "Livestock Services", url: "http://www.dls.gov.bd/", tags: [] },
    ],
  },
  {
    id: "transport",
    title: "পরিবহন (BRTA)",
    icon: Truck,
    color: "from-orange-500 to-red-600",
    services: [
      { name: "BRTA সেবা", desc: "ড্রাইভিং লাইসেন্স/গাড়ি", url: "https://bsp.brta.gov.bd/", tags: ["driving"] },
      { name: "DL ভেরিফিকেশন", desc: "Driving License Check", url: "https://dlchecker.brta.gov.bd/", tags: [] },
      { name: "যানবাহন তথ্য", desc: "Vehicle Information", url: "https://vehicle.brta.gov.bd/", tags: [] },
      { name: "ফিটনেস/ট্যাক্স টোকেন", desc: "BRTA ফি পরিশোধ", url: "https://bsp.brta.gov.bd/", tags: [] },
    ],
  },
  {
    id: "social",
    title: "সমাজসেবা ও ভাতা",
    icon: HandHeartIcon,
    color: "from-teal-500 to-emerald-600",
    services: [
      { name: "সমাজসেবা অধিদপ্তর", desc: "DSS — বয়স্ক/বিধবা ভাতা", url: "https://dss.gov.bd/", tags: ["allowance"] },
      { name: "MIS ভাতা পেমেন্ট", desc: "ভাতা পরিশোধ যাচাই", url: "https://mis.bhata.gov.bd/", tags: [] },
      { name: "প্রতিবন্ধী সেবা", desc: "Disability ID Card", url: "https://www.dis.gov.bd/", tags: ["disability"] },
      { name: "মুক্তিযোদ্ধা পোর্টাল", desc: "Freedom Fighter Welfare", url: "https://mlwa.gov.bd/", tags: [] },
    ],
  },
  {
    id: "info",
    title: "তথ্য ও সাধারণ",
    icon: Phone,
    color: "from-sky-500 to-cyan-600",
    services: [
      { name: "৩৩৩ — সরকারি তথ্য", desc: "National Helpline 333", url: "https://www.333.gov.bd/", tags: ["helpline"] },
      { name: "MyGov", desc: "সব সেবা এক ছাদের নিচে", url: "https://www.mygov.bd/", tags: ["mygov"] },
      { name: "জাতীয় তথ্য বাতায়ন", desc: "National Web Portal", url: "https://bangladesh.gov.bd/", tags: [] },
      { name: "একসেবা", desc: "ekShop / ekPay", url: "https://ekpay.gov.bd/", tags: ["ekpay"] },
      { name: "Form Portal", desc: "সব সরকারি ফর্ম", url: "https://forms.mygov.bd/", tags: ["form"] },
      { name: "মন্ত্রিপরিষদ বিভাগ", desc: "Cabinet Division", url: "https://cabinet.gov.bd/", tags: [] },
    ],
  },
];

// fix icon ref (HandHeart from lucide)
function HandHeartIcon(props: any) {
  // re-export from lucide to avoid unused import lint
  const { HandHeart } = require("lucide-react");
  return <HandHeart {...props} />;
}

const FAV_KEY = "gov-services-favorites-v1";

function ServicesPage() {
  const [search, setSearch] = useState("");
  const [favs, setFavs] = useState<string[]>([]);

  useEffect(() => {
    try { setFavs(JSON.parse(localStorage.getItem(FAV_KEY) || "[]")); } catch {}
  }, []);

  const toggleFav = (url: string) => {
    setFavs((prev) => {
      const next = prev.includes(url) ? prev.filter((x) => x !== url) : [...prev, url];
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
      return next;
    });
  };

  const q = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!q) return CATEGORIES;
    return CATEGORIES.map((c) => ({
      ...c,
      services: c.services.filter((s) =>
        [s.name, s.desc, ...(s.tags || [])].join(" ").toLowerCase().includes(q)
      ),
    })).filter((c) => c.services.length > 0);
  }, [q]);

  const favServices = useMemo(() => {
    const map = new Map<string, { svc: Service; cat: string }>();
    CATEGORIES.forEach((c) => c.services.forEach((s) => map.set(s.url, { svc: s, cat: c.title })));
    return favs.map((u) => map.get(u)).filter(Boolean) as { svc: Service; cat: string }[];
  }, [favs]);

  const totalCount = CATEGORIES.reduce((n, c) => n + c.services.length, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="hero-mesh relative overflow-hidden rounded-3xl px-6 py-8 shadow-glow">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs font-medium backdrop-blur">
            <Globe className="h-3.5 w-3.5" /> বাংলাদেশ সরকারি সেবা
          </div>
          <h1 className="mt-3 text-2xl font-bold sm:text-3xl">সকল সরকারি সেবা — এক ক্লিকে</h1>
          <p className="mt-1 max-w-2xl text-sm opacity-90">
            NID, জন্ম নিবন্ধন, পাসপোর্ট, ভূমি, কর, পুলিশ, শিক্ষা, স্বাস্থ্য, ইউটিলিটি বিল — A to Z সব সেবার লিংক বুকমার্ক করুন ও দ্রুত এক্সেস নিন।
            <span className="ml-1 opacity-75">({totalCount}+ সেবা)</span>
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="সেবা খুঁজুন: NID, পাসপোর্ট, খতিয়ান, বিদ্যুৎ বিল…"
          className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-10 text-sm"
        />
        {search && (
          <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Favorites */}
      {favServices.length > 0 && !q && (
        <section>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> আপনার বুকমার্ক
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {favServices.map(({ svc, cat }) => (
              <ServiceCard key={svc.url} svc={svc} category={cat} isFav onToggleFav={() => toggleFav(svc.url)} />
            ))}
          </div>
        </section>
      )}

      {/* Categories */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-10 text-center">
          <p className="text-sm text-muted-foreground">কোনো সেবা পাওয়া যায়নি। অন্য কীওয়ার্ড ব্যবহার করুন।</p>
        </div>
      ) : (
        filtered.map((cat) => {
          const Icon = cat.icon;
          return (
            <section key={cat.id}>
              <div className="mb-3 flex items-center gap-2.5">
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${cat.color} text-white shadow-md`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold sm:text-lg">{cat.title}</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {cat.services.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {cat.services.map((svc) => (
                  <ServiceCard
                    key={svc.url}
                    svc={svc}
                    isFav={favs.includes(svc.url)}
                    onToggleFav={() => toggleFav(svc.url)}
                  />
                ))}
              </div>
            </section>
          );
        })
      )}

      <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
        <strong>নোট:</strong> সকল লিংক বাংলাদেশ সরকারের অফিসিয়াল ওয়েবসাইটে নিয়ে যাবে। ⭐ আইকনে ক্লিক করে যেকোনো সেবা বুকমার্ক করুন — পরবর্তীতে উপরে দেখাবে।
      </div>
    </div>
  );
}

function ServiceCard({ svc, category, isFav, onToggleFav }: {
  svc: Service; category?: string; isFav: boolean; onToggleFav: () => void;
}) {
  return (
    <div className="group relative flex items-start gap-2 rounded-xl border border-border bg-card p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md">
      <a
        href={svc.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex-1 min-w-0"
      >
        <div className="flex items-center gap-1.5">
          <h3 className="truncate text-sm font-semibold leading-tight group-hover:text-primary">{svc.name}</h3>
          <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
        </div>
        <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{svc.desc}</p>
        {category && <p className="mt-1 text-[10px] font-medium text-primary/70">{category}</p>}
      </a>
      <button
        onClick={onToggleFav}
        className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted"
        title={isFav ? "বুকমার্ক সরান" : "বুকমার্ক করুন"}
        aria-label={isFav ? "Remove bookmark" : "Add bookmark"}
      >
        <Star className={`h-4 w-4 ${isFav ? "fill-amber-400 text-amber-400" : ""}`} />
      </button>
    </div>
  );
}
