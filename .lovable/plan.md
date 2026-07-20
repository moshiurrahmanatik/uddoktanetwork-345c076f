## লক্ষ্য
বর্তমানে চারটি আলাদা পেজ (/ledger, /reports, /applications, /customers) — প্রতিটি নিজের ডেটা নিয়ে বিচ্ছিন্ন। এগুলোকে **গ্রাহক-কেন্দ্রিক একক হাবে** যুক্ত করব, যেখানে একজন গ্রাহকের সব কিছু (আবেদন, পেমেন্ট, বকেয়া, আয়) এক জায়গায় দেখা ও ম্যানেজ করা যাবে।

## নতুন কাঠামো

```text
/hub  (নতুন — চারটি মডিউলের জন্য একক প্রবেশদ্বার)
 ├── Tab: সারাংশ (Overview)
 │     আজকের বিক্রয়/আয়/বকেয়া + শীর্ষ গ্রাহক + সাম্প্রতিক আবেদন
 ├── Tab: গ্রাহক  → কার্ড গ্রিড; কার্ডে ক্লিক = ড্রয়ার
 │     ড্রয়ারে ৪টি ইনার-ট্যাব: প্রোফাইল | আবেদন | লেনদেন | আয়
 ├── Tab: আবেদন → কার্ড লিস্ট; প্রতিটি কার্ডে গ্রাহকের নাম ক্লিকে ওই ড্রয়ার
 ├── Tab: দৈনিক হিসাব → ledger entries + প্রতিটি রো গ্রাহক/আবেদনের সাথে লিঙ্কড
 └── Tab: রিপোর্ট → চার্ট + এক্সপোর্ট (আগের /reports কনটেন্ট)
```

পুরনো ৪টি রুট redirect করবে `/hub?tab=<name>`-এ, যাতে বুকমার্ক ও লিঙ্ক না ভাঙে।

## ফাংশনাল কানেকশন (ইন্টিগ্রেশন লজিক)

1. **আবেদন → গ্রাহক অটো-লিঙ্ক**: নতুন আবেদন সাবমিটের সময় phone/NID match করে বিদ্যমান customer খুঁজে বের করবে; না পেলে নতুন customer row তৈরি করবে (`customers` টেবিলে)। আবেদনে `customer_id` (nullable) কলাম যোগ হবে।
2. **আবেদন → লেনদেন অটো-এন্ট্রি**: আবেদনে ফি সেট থাকলে auto `ledger_entries` row তৈরি হবে (kind=service, paid=false initially)। স্ট্যাটাস "delivered" হলে paid=true হবে।
3. **গ্রাহক ড্রয়ারে ইউনিফাইড ভিউ**: একটি গ্রাহকের সব `applications` + সব `ledger_entries` + মোট আয়/বকেয়া এক clique — customer_id বা phone দিয়ে জয়েন।
4. **রিপোর্টে ড্রিলডাউন**: চার্টের বার/সেগমেন্টে ক্লিক করলে সংশ্লিষ্ট আবেদন/লেনদেন ফিল্টার্ড ট্যাবে জাম্প।
5. **গ্লোবাল সার্চ**: হাবের টপে একটি সার্চ বার — নাম/মোবাইল/NID দিয়ে যেকোনো ট্যাব থেকে সরাসরি গ্রাহক ড্রয়ার খুলবে।

## ডিজাইন (কার্ড ও ট্যাব ভিত্তিক)

- হেডার: hero-mesh গ্র্যাডিয়েন্ট কার্ড — আজকের KPI (আয়, বকেয়া, নতুন আবেদন, সক্রিয় গ্রাহক)
- মূল Tabs bar (5 items) — sticky, mobile-friendly
- প্রতিটি ট্যাবে card-premium গ্রিড (মোবাইলে 1 col, ডেস্কটপে 2-3)
- গ্রাহক কার্ড: avatar circle + নাম + phone + badge (মোট আবেদন সংখ্যা, বকেয়া থাকলে amber dot)
- আবেদন কার্ড: status ribbon + গ্রাহক নাম chip (ক্লিকযোগ্য) + expected date
- Drawer: shadcn Sheet — right side, w-full sm:w-[560px]; ভেতরে Tabs

## টেকনিক্যাল কাজ

**ডাটাবেস মাইগ্রেশন**
- `applications` টেবিলে `customer_id UUID REFERENCES public.customers(id)` কলাম যোগ (nullable, index)
- Backfill trigger/query: বিদ্যমান আবেদনগুলোকে phone/NID দিয়ে customer-এ ম্যাপ করা
- `ledger_entries`-এ `application_id UUID` কলাম যোগ (আগে থেকেই থাকলে skip)
- Trigger: `applications` insert → find/create customer + attach; `applications` update status=delivered → mark related ledger paid

**ফাইল**
- New: `src/routes/hub.tsx` — main hub with tabs, uses `validateSearch` for `?tab=` and `?customer=`
- New: `src/components/hub/OverviewTab.tsx`, `CustomersTab.tsx`, `ApplicationsTab.tsx`, `LedgerTab.tsx`, `ReportsTab.tsx`, `CustomerDrawer.tsx`, `GlobalSearchBar.tsx`
- Refactor: `/customers`, `/applications`, `/reports`, `/ledger` — replace with thin redirect components (`throw redirect({ to: "/hub", search: { tab: "..." } })`)
- Update: `AppSidebar.tsx`, `BottomNav.tsx` — চারটি এন্ট্রি একটি "হাব" এন্ট্রিতে পরিণত (subitems হিসেবে ট্যাব-ডিপ লিঙ্ক)
- Update: `ApplyForm.tsx` — সাবমিটের সময় customer resolve/create কল যোগ

**লাইব্রেরি**
- বিদ্যমান কনটেন্ট (chart, filters, export logic) কপি করা হবে না — মূল লজিক `src/lib/` হেলপারে সরিয়ে নেব যাতে দুটি জায়গা থেকে ব্যবহার সহজ হয়

## রোলআউট
- একই টার্নে সব কাজ (মাইগ্রেশন → নতুন কম্পোনেন্ট → রুট redirect → nav update)
- পুরনো URL ভাঙবে না (redirect)
- বিদ্যমান ডেটা backfill মাইগ্রেশনেই সম্পন্ন

## সীমা
- shop মডিউলগুলো (/shop/*) এই ইউনিফিকেশনের বাইরে — সেগুলোর নিজস্ব ফ্লো আছে
- Admin panel অপরিবর্তিত