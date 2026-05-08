# Phase 2 পরিকল্পনা

আপনার অগ্রাধিকার অনুযায়ী চারটি ফিচার ৪টি ছোট ধাপে যোগ করব। প্রতিটি ধাপ স্বাধীনভাবে কাজ করবে।

---

## ধাপ ১ — ডেভলপার ছবি আপলোড (সবচেয়ে ছোট, আগে করব)

- নতুন public storage bucket: `developer-assets`
- `about-developer` পেজে: যদি লগইন করা ইউজার admin হন → "ছবি আপলোড" বাটন দেখাবে
- ছবিটি bucket-এ যাবে, public URL `app_settings` টেবিলে save হবে (key=`developer_photo_url`)
- নতুন টেবিল: `app_settings (key text PK, value jsonb, updated_at)` — admin শুধু লিখতে পারবে, সবাই পড়তে পারবে

## ধাপ ২ — Add to Home Screen (PWA-lite)

- `public/manifest.json` তৈরি (নাম, icons, `display: standalone`, theme color)
- `public/icon-192.png` ও `public/icon-512.png` জেনারেট
- `index.html`-এ `<link rel="manifest">` ও `apple-touch-icon` যোগ
- কোনো service worker নয় (preview ভাঙবে) — শুধু install-ability

## ধাপ ৩ — নতুন সেবা মডিউল

বর্তমান `ledger_entries.label` free-text, তাই backend-এ schema change দরকার নেই — শুধু UI-তে predefined সেবা টেমপ্লেট যোগ:

- `src/lib/service-presets.ts`: পল্লী বিদ্যুৎ বিল, বিকাশ/নগদ এজেন্ট, পাসপোর্ট, ই-নামজারি, ট্রেড লাইসেন্স — প্রতিটির default customer_fee/govt_fee সাজেশন
- ledger পেজে "সেবা যোগ" ফর্মে dropdown দিয়ে preset বাছাই → fields auto-fill
- Reports পেজে এই সেবাগুলো আলাদা category হিসেবে দেখাবে

## ধাপ ৪ — মালিক/সহকারী মাল্টি-লগইন + পারমিশন (সবচেয়ে বড়)

### ডেটা মডেল

- নতুন enum `staff_role`: `owner`, `assistant`
- নতুন টেবিল `udc_staff`:
  - `id, owner_id (uuid, মালিকের user_id), staff_user_id, role, can_delete bool, can_edit_payments bool, created_at`
- helper function `public.get_data_owner(_user_id uuid)` — যদি সহকারী হয় তো মালিকের user_id ফেরত দেয়, নইলে নিজের
- helper `public.is_staff_of(_owner uuid, _staff uuid)` SECURITY DEFINER

### RLS পরিবর্তন

সব main টেবিলে (`ledger_entries`, `applications`, `customers`, `birth_records`, `voter_records`, `vgf_*`, `nid_scans`, `uploads`):
- SELECT: `user_id = get_data_owner(auth.uid())` → মালিক ও সহকারী একই ডেটা দেখবে
- INSERT: সহকারী মালিকের `user_id` দিয়ে insert করবে (auto via trigger)
- DELETE: শুধু মালিক বা `can_delete=true` সহকারী
- UPDATE on payment fields (paid, customer_fee): শুধু মালিক বা `can_edit_payments=true`

### অডিট লগ

- নতুন টেবিল `audit_logs (id, actor_id, owner_id, table_name, row_id, action, before jsonb, after jsonb, created_at)`
- প্রতিটি main টেবিলে generic trigger যা auto log করবে
- `/audit` route — শুধু মালিক দেখতে পাবে

### UI

- Settings পেজে নতুন section "কর্মচারী ব্যবস্থাপনা" (শুধু মালিকের জন্য):
  - ইমেইল দিয়ে সহকারী invite (already-registered ইউজার যোগ করবে)
  - পারমিশন toggle: "টাকা ডিলিট করতে পারবে", "Payment edit করতে পারবে"
  - সহকারী remove
- Ledger/Apps পেজে delete বাটন: যদি permission না থাকে তো disabled + tooltip
- Header-এ ছোট badge: "মালিক" / "সহকারী (X-এর হয়ে কাজ করছেন)"

---

## প্রযুক্তিগত বিস্তারিত

- Existing `is_approved()` চেক বহাল থাকবে
- Migrations একসাথে নয় — প্রতি ধাপে আলাদা migration
- Type regeneration প্রতি migration-এর পর auto হবে
- Audit trigger সব table-এ একই function ব্যবহার করবে (DRY)
- সহকারীর initial signup আগের মতই pending → admin approve করার পর মালিক invite করতে পারবে

## ক্রম ও সময়

১ → ২ → ৩ → ৪ — এই ক্রমে আগাব। ধাপ ৪ আকারে অন্য তিনটির যোগফলের চেয়ে বড়, তাই শেষে।

approve করলে এক মেসেজে ধাপ ১ ও ২ একসাথে শেষ করব, তারপর ধাপ ৩, তারপর ধাপ ৪।
