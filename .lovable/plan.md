# সুপার এডমিন প্যানেলে ইউজার প্যানেলের সকল ফাংশন

## লক্ষ্য
ইউজার প্যানেলে যা যা আছে — ড্যাশবোর্ড, এপ্লিকেশন, জন্ম রেকর্ড, ভোটার, কাস্টমার, লেজার, ট্যাক্স, ভিজিএফ প্রোগ্রাম, কাস্টম লিস্ট, NID স্ক্যান, আপলোড, রিপোর্ট, রিচার্জ, প্রোফাইল ইত্যাদি — এর প্রতিটি যেন সুপার এডমিন প্যানেল থেকে যেকোনো ইউজারের জন্য view / create / edit / delete করা যায়। বর্তমানে শুধু "Content Browser" নামে একটা generic টেবিল-CRUD আছে, কিন্তু এটা একদম raw — proper UI নেই।

## বর্তমান অবস্থা
- `/admin` — ইউজার ম্যানেজমেন্ট, সিস্টেম ওভারভিউ, কন্টেন্ট ব্রাউজার (raw), রিচার্জ, সরকারি সেবা, সেটিংস
- `/admin/$userId` — প্রোফাইল এডিট, role toggle, password reset, magic link, delete, generic content browser
- Server functions: `adminListRows`, `adminUpdateRow`, `adminDeleteRow` (১৭টি টেবিলের জন্য) — কিন্তু **create** নেই
- প্রতিটি user-page (`/applications`, `/birth`, etc.) `useProfile().user.id` দিয়ে নিজের ডেটা লোড করে — admin override নেই

## পরিকল্পনা — ৩ ধাপে

### ধাপ ১ — Foundation (এই বার্তায় বাস্তবায়ন)
**লক্ষ্য:** Admin যেকোনো ইউজারের কন্টেক্সটে ইউজার-প্যানেলের সকল পেজ ব্রাউজ ও সম্পাদনা করতে পারবেন।

1. **`adminCreateRow` server function** — যেকোনো allowed টেবিলে নির্দিষ্ট ইউজারের নামে রো ইনসার্ট করতে পারবে (RLS bypass via service role)।
2. **`adminBulkDelete` server function** — একাধিক রো একসাথে ডিলিট।
3. **`AdminOwnerContext`** — একটা React context যা admin "view-as user" সেট করলে সব hook (`useProfile.user.id` ইত্যাদির পরিবর্তে) এই owner_id ব্যবহার করবে।
4. **`useDataOwner()` হুক** — পেজগুলো এর মাধ্যমে owner_id পাবে; admin না হলে নিজের id, admin হলে impersonated id।
5. **`/admin/$userId` পেজে নতুন "ইউজার ওয়ার্কস্পেস" সেকশন** — বাঁদিকে user-sidebar এর মতই মেনু (ড্যাশবোর্ড, এপ্লিকেশন, জন্ম, ভোটার, কাস্টমার, লেজার, ট্যাক্স, ভিজিএফ, লিস্ট, NID, আপলোড, রিপোর্ট), ক্লিক করলে ডানদিকে সেই ইউজারের ডেটা দিয়ে সেই ফিচারের UI রেন্ডার হবে।
6. **Enhanced `ContentBrowser`** — প্রতিটি টেবিলের জন্য schema-aware ফর্ম, "নতুন রেকর্ড যোগ" বাটন, multi-select + bulk delete, কলাম সার্চ।

### ধাপ ২ — Feature-specific Admin Tools (পরবর্তী বার্তা)
প্রতিটি ফিচারের জন্য আলাদা admin-friendly ভিউ:
- **Applications Manager** — সকল ইউজারের আবেদন, status filter, batch approve
- **Birth/Voter Records Manager** — সার্চ, edit modal, export
- **Customers/Ledger/Tax/VGF/Lists** — owner-context দিয়ে existing pages reuse
- **Wallet Manager** — যেকোনো ইউজারের ব্যালেন্স adjust, transaction history

### ধাপ ৩ — Cross-cutting Controls (পরবর্তী বার্তা)
- **Bulk actions** — multiple users select করে bulk approve/ban
- **Activity feed** — সকল ইউজারের সাম্প্রতিক audit_logs একসাথে
- **Global search** — phone/email/NID দিয়ে যেকোনো রেকর্ড খুঁজে বের করা
- **Storage manager** — bucket-wise file browser, delete orphan files
- **Settings expansion** — daily fee, holiday list, referral %, system notice

## এই বার্তায় বাস্তবায়ন (ধাপ ১) — ফাইল পরিবর্তন

### নতুন/পরিবর্তিত
- `src/lib/admin.functions.ts` — `adminCreateRow`, `adminBulkDelete`, `adminAdjustWallet` যোগ
- `src/hooks/use-owner.tsx` — `AdminOwnerProvider` + `useDataOwner()` hook (নতুন)
- `src/components/admin/ContentBrowser.tsx` — create button + form modal, multi-select, bulk delete, সাধারণ কলাম সার্চ
- `src/components/admin/UserWorkspace.tsx` — নতুন: ইউজার-ভিউ সাইডবার মেনু + iframe-মুক্ত embedded feature panels
- `src/routes/admin_.$userId.tsx` — নতুন "ইউজার ওয়ার্কস্পেস" tab যোগ
- `src/routes/admin.tsx` — মূল প্যানেলে এক "ইম্পারসোনেট" শর্টকাট: যেকোনো ইউজারের পাশে "ওয়ার্কস্পেস খুলুন" বাটন

## টেকনিক্যাল নোট
- RLS bypass হয় service role দিয়ে (`getAdmin()`), তাই admin যেকোনো user_id দিয়ে insert/update/delete করতে পারে।
- "View-as user" mode browser-side context — কোনো actual session swap না; শুধু UI level-এ owner_id override।
- ইনপুট ফর্মে dangerous কলাম (id, user_id, created_at) read-only রাখা হবে; user_id auto-set হবে selected owner দিয়ে।
- টাইপ সেফটি: per-table column metadata একটা client-side const-এ রাখা হবে যাতে ফর্ম জানে কোন field কী type।

## কী আউট-অফ-স্কোপ (এখনই না)
- Mobile-uploads token flow change
- Edge function changes
- নতুন database schema migration
- Storage file editor

অনুমোদন দিন → আমি ধাপ ১ এখনই বাস্তবায়ন করছি।