
নতুন রিচার্জ / নতুন ইউজার সাইনআপ / স্টোরেজ আপগ্রেড আবেদন — এই ৩টার একটাও এলে সুপার এডমিন-এর Telegram + WhatsApp + Email — তিন জায়গায় সাথে সাথে notification যাবে। এডমিন প্যানেলে অন/অফ ও কনফিগ করা যাবে।

## যেভাবে কাজ করবে

```text
[User action]                           [Alert channels]
রিচার্জ আবেদন   ─┐                     ┌─→ Telegram bot
নতুন সাইনআপ    ─┼─→ sendAdminAlert() ─┼─→ WhatsApp (CallMeBot)
স্টোরেজ আপগ্রেড ─┘   (server fn)       └─→ Email (Lovable Emails)
```

## ধাপ

### 1. এডমিন অ্যালার্ট কনফিগ (app_settings-এ নতুন key)
Key: `admin_alerts` — allowlist-এ যুক্ত করে সুপার এডমিন-only read/write। ফিল্ড:
- `enabled_channels`: [telegram, whatsapp, email]
- `telegram_chat_id` (আপনার নিজের chat ID — @userinfobot থেকে পাবেন)
- `whatsapp_phone` (আপনার নাম্বার, country code সহ যেমন 8801XXXXXXXXX)
- `whatsapp_apikey` (CallMeBot API key)
- `admin_email` (আপনার ইমেইল)
- `alert_on`: {recharge: true, signup: true, storage_upgrade: true}

### 2. এডমিন প্যানেলে নতুন সেকশন `AdminAlertsSettings.tsx`
`/admin` → Settings tab-এ যুক্ত হবে। প্রতিটা চ্যানেলের জন্য:
- চেকবক্স (এনাবল/ডিসাবল)
- ফিল্ড (chat ID / phone+key / email)
- **"টেস্ট মেসেজ পাঠান"** বাটন — সাথে সাথে যাচাই

সেটআপ গাইড কার্ডে থাকবে:
- **Telegram**: BotFather-এ `/newbot` → token পাবেন → workspace-এ Telegram connector connect করলেই হবে; আপনার chat ID লাগবে (@userinfobot থেকে)।
- **WhatsApp (CallMeBot)**: +34 644 51 95 23 নাম্বারে "I allow callmebot to send me messages to this number" মেসেজ পাঠান → API key পাবেন।
- **Email**: Lovable email domain setup করলেই built-in চলবে।

### 3. `sendAdminAlert()` server function
`src/lib/admin-alerts.functions.ts` — সব চ্যানেলে parallel পাঠাবে, একটার fail অন্যটাকে ব্লক করবে না। ইনপুট: `{ kind, title, body, link }`।

- Telegram → connector gateway `POST /sendMessage`
- WhatsApp → `https://api.callmebot.com/whatsapp.php?phone=...&text=...&apikey=...`
- Email → Lovable email queue (`enqueue_email` RPC) — verified sender থেকে যাবে

### 4. ট্রিগার — যেসব জায়গায় কল হবে
Client-side, insert সফল হওয়ার পরপরই:
- `src/routes/recharge.tsx` — নতুন রিচার্জ আবেদন জমা দেওয়ার পর
- `src/routes/auth.tsx` — নতুন udyokta signup পেন্ডিং হলে
- `src/routes/storage-upgrade.tsx` — নতুন স্টোরেজ আপগ্রেড আবেদনে

মেসেজ ফরম্যাট উদাহরণ:
```
🔔 নতুন রিচার্জ আবেদন
নাম: করিম মিয়া
পরিমাণ: ৳500
মাধ্যম: bKash | TrxID: 8N7A6B5C4D
→ https://uddoktanetwork.com/admin
```

## Technical section

- **New file**: `src/lib/admin-alerts.functions.ts` — `sendAdminAlert` (public server fn, no auth — internal call) + `sendTestAlert` (auth + admin role check).
- **New component**: `src/components/admin/AdminAlertsSettings.tsx` — form, load/save via `getSetting/setSetting('admin_alerts', ...)`.
- **Migration**: allowlist-এ `admin_alerts` key যোগ করা (app_settings SELECT policy তে); super admin-only WRITE।
- **Connectors**: Telegram connector connect করতে হবে (`standard_connectors--connect`) — connect হলে `TELEGRAM_API_KEY` env inject হবে। CallMeBot এর কোন secret লাগে না — public URL। Email — Lovable email domain না থাকলে setup dialog দেখাব।
- **Failure handling**: server fn silently logs channel-wise errors, চ্যানেল fail করলে user flow বাধাগ্রস্ত হয় না।
- **Rate limit**: CallMeBot free tier = ~15 msg/hour। বেশি হলে skip করে Telegram + Email-এই যাবে।

approve দিলে বানানো শুরু করি।
