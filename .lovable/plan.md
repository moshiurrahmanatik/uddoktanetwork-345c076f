## লক্ষ্য

দুটি ভাগে কাজ — (A) সুপার এডমিন প্যানেলের ভাঙা ফিচারগুলো ঠিক করা, (B) ব্যালেন্স ভিত্তিক ব্যবহার মডেল চালু করা।

---

## অংশ A — সুপার এডমিন প্যানেল ফিক্স

বর্তমান ৩টি ট্যাব / লিংক সম্ভাব্য সমস্যা চেক করব এবং ফিক্স করব:

1. **সিস্টেম ওভারভিউ** (`AdminOverview` → `admin_get_overview` RPC)
   - RPC-তে রো কাউন্ট `pg_class.reltuples` থেকে আসে — অনেক টেবিলে এটা ০ দেখাচ্ছে। সঠিক কাউন্ট পেতে `admin_get_overview` ফাংশন রিরাইট করব (টেবিল-পার-টেবিল `count(*)`)।
   - storage বাকেটের সাইজ ০ হলে ক্লিনআপ।

2. **কন্টেন্ট ব্রাউজার** (`ContentBrowser` → `adminListRows`)
   - `feedback`, `app_settings`, `udc_staff`, `audit_logs` whitelist-এ যোগ করব।
   - নতুন `recharge_requests`, `user_wallets`, `referrals` যোগ করব।
   - সার্চ বক্স যোগ + কলাম জুম ইম্প্রুভ।

3. **ফিডব্যাক ম্যানেজমেন্ট** (`/admin/feedback`)
   - রুট আছে কিনা যাচাই, status/notes আপডেট ঠিক আছে কিনা চেক, 500 এরর হলে সারিয়ে নেব।

**নতুন ট্যাব যোগ:** "রিচার্জ অনুমোদন" — pending recharge requests দেখাবে, অ্যাপ্রুভ/রিজেক্ট বাটন।

---

## অংশ B — ব্যালেন্স / রিচার্জ / রেফারেল

### ১. ডাটাবেস

নতুন টেবিল:
- `user_wallets(user_id PK, balance numeric, last_charged_on date, created_at, updated_at)`
- `wallet_transactions(id, user_id, kind: 'recharge'|'daily_fee'|'referral_bonus'|'admin_adjust', amount, note, created_at, ref_id)`
- `recharge_requests(id, user_id, amount, method, reference, screenshot_url, status: 'pending'|'approved'|'rejected', admin_notes, reviewed_by, reviewed_at, created_at)`
- `referrals(id, referrer_id, referee_id UNIQUE, code, first_recharge_id, bonus_amount, status: 'pending'|'paid', created_at)`
- `profiles`-এ `referral_code text UNIQUE`, `referred_by uuid` কলাম যোগ।

ফাংশন:
- `charge_daily_fee(_user_id)` — আজ চার্জ না হলে ৳২ কাটে, না থাকলে false। SECURITY DEFINER।
- `approve_recharge(_request_id)` — বাকেট আপডেট, ওয়ালেটে যোগ, রেফারেল প্রথম রিচার্জ হলে ১০% রেফারারকে ক্রেডিট।
- `get_or_create_wallet(_user_id)`।

RLS: ইউজার নিজের ওয়ালেট/ট্রানজ্যাকশন/রিচার্জ-রিকোয়েস্ট দেখবে; অ্যাডমিন সব দেখবে ও আপডেট করবে।

স্টোরেজ: বিদ্যমান `payment-proofs` বাকেট রিইউজ করা যাবে।

### ২. ফ্রন্টএন্ড

- **`useWallet` হুক** — `balance`, `lowBalance`, রিফ্রেশ।
- **`WalletGate` কম্পোনেন্ট** — `RequireAuth`-এর ভেতর; ব্যালেন্স ০ হলে রিচার্জ পেইজে রিডাইরেক্ট/মডাল।
- **লগইন পরে টোস্ট** — `App.tsx`/`__root` এ ওয়ালেট লোড করে ব্যালেন্স < ১০ হলে হলুদ টোস্ট, ০ হলে লাল।
- **নতুন রুট `/recharge`** — বর্তমান ব্যালেন্স, ট্রানজ্যাকশন হিস্ট্রি, "নতুন রিচার্জ রিকোয়েস্ট" ফর্ম (amount, method, reference, screenshot upload), রেফারেল কোড + লিংক শেয়ার।
- **সাইন-আপ ফর্ম** — অপশনাল `referral_code` ইনপুট; `?ref=CODE` URL প্যারাম থেকে অটো-ফিল।
- **এডমিন রিচার্জ ট্যাব** — pending list, screenshot view, approve/reject।

### ৩. দৈনিক চার্জ ট্রিগার

ক্লায়েন্ট-সাইড: লগইন/অ্যাপ লোডে `charge_daily_fee` কল হবে (নিজের ইউজারের জন্য)। ফাংশনটি idempotent (`last_charged_on = today` চেক)।

একই সাথে অপশনাল `pg_cron` দৈনিক জব — ব্যাকআপ হিসেবে।

---

## টেকনিক্যাল ফাইল লিস্ট

**Migrations:**
1. `wallets` + `wallet_transactions` + `recharge_requests` + `referrals` + `profiles` কলাম + ফাংশন + RLS।

**নতুন ফাইল:**
- `src/lib/wallet.ts` (ক্লায়েন্ট হেল্পার)
- `src/hooks/use-wallet.ts`
- `src/components/WalletGate.tsx`
- `src/routes/recharge.tsx`
- `src/components/admin/RechargeRequests.tsx`

**আপডেট:**
- `src/components/admin/AdminOverview.tsx` (RPC ফিক্স)
- `src/components/admin/ContentBrowser.tsx` (whitelist + সার্চ)
- `src/lib/admin.functions.ts` (নতুন টেবিল whitelist + recharge approve/reject fn)
- `src/routes/admin.tsx` (নতুন ট্যাব)
- `src/routes/admin.feedback.tsx` (যদি ভাঙা থাকে)
- `src/components/RequireAuth.tsx` (WalletGate ইনজেক্ট)
- `src/components/ApplyForm.tsx` (referral code ইনপুট)
- `src/routes/auth.tsx` (URL `?ref=` রিড)
- `src/routes/__root.tsx` বা `AppLayout.tsx` (লগইন টোস্ট)

---

## ক্ল্যারিফিকেশন প্রশ্ন (ইমপ্লিমেন্টেশনে যাওয়ার আগে নিশ্চিত হতে চাই)

1. **প্রথম রিচার্জের ১০% রেফারেল**: রেফারার-ই শুধু পাবে নাকি নতুন ইউজারও স্বাগত বোনাস পাবে? (আমি ধরে নিচ্ছি শুধু রেফারার পাবে।)
2. **মিনিমাম রিচার্জ অ্যামাউন্ট**: কত? (ডিফল্ট ৳৬০ = ৩০ দিন রাখব?)
3. **এডমিন/সহকারী** কি ব্যালেন্স থেকে মুক্ত নাকি তাদেরও কাটবে? (আমি ধরে নিচ্ছি অ্যাডমিন মুক্ত, সহকারীও মুক্ত — চার্জ শুধু মালিকের ওয়ালেট থেকে যাবে।)

আপনি অনুমতি দিলে এই প্ল্যান অনুযায়ী এগোব। উপরের ৩টি ডিফল্ট ঠিক থাকলে শুধু "ঠিক আছে" বললেই হবে।