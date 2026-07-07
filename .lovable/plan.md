# Web Push নোটিফিকেশন সিস্টেম

## যেভাবে কাজ করবে

```
[User visits app] → SW register → "Enable notifications" click
   → browser permission → PushSubscription তৈরি → DB-তে save
[Admin/User action] → serverFn sendPush({audience, title, body, url})
   → DB থেকে subscription লোড → VAPID JWT sign (Web Crypto)
   → POST to endpoint (fcm.googleapis.com / etc)
   → user-এর phone/browser-এ notification ✅
```

## ধাপ

### 1. VAPID keys (একবার)
- `generate_secret` দিয়ে `VAPID_PUBLIC_KEY` (base64url P-256 public) + `VAPID_PRIVATE_KEY` তৈরি
- Web Crypto-তে VAPID JWT sign (ES256) — Cloudflare Worker compatible
- এই অ্যাপ Worker-এ চলে, তাই `web-push` npm package (Node-only) ব্যবহার করব না

### 2. Database
```sql
CREATE TABLE public.push_subscriptions (
  id uuid PK,
  user_id uuid → auth.users,
  endpoint text UNIQUE,
  p256dh text, auth text,
  user_agent text,
  created_at, last_used_at
);
```
- RLS: user নিজের subscription CRUD; admin সব SELECT
- GRANT authenticated: SELECT/INSERT/UPDATE/DELETE (নিজের)

### 3. Service Worker
- `public/sw-push.js` — শুধু `push` + `notificationclick` handle
- বাকি অ্যাপে interfere করবে না (আলাদা scope)

### 4. Client hooks/UI
- `src/hooks/use-push.ts` — permission state, subscribe/unsubscribe
- `src/components/PushBell.tsx` — ছোট bell আইকন, ক্লিকে enable
- BottomNav বা NotificationBell-এর পাশে বসাব
- iOS Safari-তে PWA install prompt দেখাব (তাহলেই push কাজ করে)

### 5. Server function `sendPush`
`src/lib/push.functions.ts` + `src/lib/push.server.ts`:
- Input: `{ audience: "admin" | "user", userId?, title, body, url? }`
- audience = admin → সব admin-এর subscription
- audience = user → নির্দিষ্ট userId-র subscription
- VAPID JWT (Web Crypto ECDSA) → parallel POST → 410 হলে subscription delete

### 6. যেখানে trigger হবে
- **এডমিন**: `sendAdminAlert` (recharge/signup/upgrade)-এর ভিতরে ৪র্থ চ্যানেল হিসেবে push যোগ
- **উদ্যোক্তা**: recharge approve/reject → push যায় user-এর কাছে
- **গ্রাহক**: এখন scope-এ রাখব কিন্তু trigger পরে (customer-এর জন্য কোন flow trigger হবে জিজ্ঞেস করব সময়মতো)

### 7. Admin panel UI
- এডমিন অ্যালার্ট ট্যাব-এ "Push notification (এই ডিভাইস)" checkbox — enable → subscribe

## ফাইল
- New: `public/sw-push.js`, `src/hooks/use-push.ts`, `src/components/PushBell.tsx`, `src/lib/push.functions.ts`, `src/lib/push.server.ts`, migration
- Edit: `src/lib/admin-alerts.server.ts` (push যোগ), `src/components/admin/AdminAlertsSettings.tsx`, `src/components/admin/RechargeRequests.tsx`, `src/components/admin/StorageUpgradeRequests.tsx`, `src/components/AppLayout.tsx` (register SW)

## সীমাবদ্ধতা
- iOS: শুধু PWA install করলে push আসে (Safari 16.4+)
- User browser open না থাকলেও notification আসে (SW background)
- Permission user-কে allow করতে হবে — একবার deny করলে re-enable manual

approve দিলে বানানো শুরু করি।