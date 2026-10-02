# উদ্যোক্তা নেটওয়ার্ক — VPS-এ স্থানান্তরের ধাপে ধাপে গাইড

লক্ষ্য: ওয়েবসাইট + ডাটাবেস + লগইন + ফাইল — সবকিছু নিজের VPS-এ।

```text
ইউজার ──> নিজের ডোমেইন (uddoktanetwork.com)
              │
           Nginx (SSL, gzip, ক্যাশ)
           ├── /            → ওয়েবসাইট (পোর্ট 3000)
           └── api.uddoktanetwork.com → নিজস্ব Supabase (পোর্ট 8000)
                                         (ডাটাবেস, লগইন, স্টোরেজ)
```

---

## ধাপ ১ — VPS কেনা

প্রস্তাবিত কনফিগারেশন (৫০০–৫০০০ ইউজার):
- **৪ GB RAM, ২ vCPU, ৮০ GB SSD**, Ubuntu 24.04
- ভালো অপশন: Hetzner (সস্তা, ইউরোপ), Contabo, DigitalOcean / Vultr (সিঙ্গাপুর — বাংলাদেশ থেকে দ্রুত)
- বাংলাদেশি ইউজার বেশি হলে **সিঙ্গাপুর লোকেশন** বেছে নিন।

কেনার পর আপনি পাবেন: সার্ভার IP, root পাসওয়ার্ড।

## ধাপ ২ — সার্ভার প্রস্তুত (একবারই)

```bash
ssh root@আপনার_IP
curl -fsSL https://raw.githubusercontent.com/<আপনার-github>/<repo>/main/deploy/setup-server.sh | bash
```
অথবা `deploy/setup-server.sh` ফাইলটি সার্ভারে কপি করে চালান। এটি Docker, Node/Bun, Nginx, Certbot, PM2, ফায়ারওয়াল সেট করে।

## ধাপ ৩ — নিজস্ব Supabase (ডাটাবেস + লগইন + স্টোরেজ)

```bash
git clone --depth 1 https://github.com/supabase/supabase /opt/supabase-src
cp -r /opt/supabase-src/docker /opt/supabase && cd /opt/supabase
cp .env.example .env
nano .env   # POSTGRES_PASSWORD, JWT_SECRET, ANON_KEY, SERVICE_ROLE_KEY,
            # SITE_URL=https://uddoktanetwork.com
            # API_EXTERNAL_URL=https://api.uddoktanetwork.com
            # SMTP_* (ইমেইল পাঠানোর জন্য)
docker compose up -d
```
ANON_KEY / SERVICE_ROLE_KEY তৈরি: https://supabase.com/docs/guides/self-hosting/docker#generate-api-keys

## ধাপ ৪ — ডাটা স্থানান্তর

1. প্রজেক্টের সব টেবিল-কাঠামো `supabase/migrations/` ফোল্ডারে আছে। নতুন ডাটাবেসে চালান:
   ```bash
   bash deploy/apply-migrations.sh
   ```
2. ডাটা: Lovable-এর Cloud → Database থেকে প্রতিটি টেবিল CSV হিসেবে এক্সপোর্ট করে নতুন ডাটাবেসে ইমপোর্ট করুন (বা Lovable সাপোর্ট থেকে পূর্ণ ডাটাবেস ব্যাকআপ চান)।
3. **লগইন অ্যাকাউন্ট**: ইউজারদের পাসওয়ার্ড এক্সপোর্ট করা যায় না। স্থানান্তরের পর সব ইউজারকে "পাসওয়ার্ড ভুলে গেছেন" দিয়ে নতুন পাসওয়ার্ড সেট করতে বলতে হবে (ইউজার আইডি একই রাখলে তাদের সব ডাটা ঠিক থাকবে)।
4. স্টোরেজের ফাইলগুলো ডাউনলোড করে নতুন স্টোরেজে আপলোড করুন।

## ধাপ ৫ — ওয়েবসাইট চালু

```bash
cd /opt && git clone <আপনার-repo> uddokta && cd uddokta
cp deploy/env.example .env       # নতুন Supabase URL ও কী বসান
cp deploy/env.example .dev.vars  # সার্ভার-সাইড গোপন কী
bun install && bun run build
pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
```

## ধাপ ৬ — Nginx + SSL

```bash
cp deploy/nginx.conf /etc/nginx/sites-available/uddokta
ln -s /etc/nginx/sites-available/uddokta /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d uddoktanetwork.com -d www.uddoktanetwork.com -d api.uddoktanetwork.com
```

## ধাপ ৭ — ডোমেইন সরানো (সবশেষে)

ডোমেইন যেখান থেকে কিনেছেন সেখানে DNS-এ:
| Type | Name | Value |
|---|---|---|
| A | @ | আপনার VPS IP |
| A | www | আপনার VPS IP |
| A | api | আপনার VPS IP |

পুরনো 185.158.133.1 রেকর্ড মুছে দিন। তারপর Lovable-এ Project Settings → Domains থেকে ডোমেইন সরিয়ে দিন।

## ধাপ ৮ — যা আলাদাভাবে ঠিক করতে হবে

- **AI ফিচার (NID OCR, AI চ্যাট, টেক্সট-টু-রেকর্ড)**: এখন Lovable AI ব্যবহার করে, VPS-এ চলবে না। নিজের Google Gemini বা OpenAI API কী লাগবে।
- **Google লগইন**: নিজের Google Cloud OAuth Client তৈরি করে Supabase `.env`-এ বসাতে হবে।
- **ZiniPay**: ব্র্যান্ড সেটিংসে ডোমেইন একই থাকলে কিছু বদলাতে হবে না; webhook URL একই থাকবে।
- **Push নোটিফিকেশন**: VAPID কী একই রাখুন, না হলে সব ইউজারকে আবার চালু করতে হবে।
- **দৈনিক ব্যাকআপ**: `deploy/backup.sh` ক্রনে দিন: `0 3 * * * bash /opt/uddokta/deploy/backup.sh`

## স্থানান্তরের ক্রম (নিরাপদভাবে)

1. VPS-এ সব সেটআপ করে `test.uddoktanetwork.com` দিয়ে পরীক্ষা
2. রাতে কম ইউজারের সময় শেষবার ডাটা কপি
3. DNS পরিবর্তন → ১–২৪ ঘণ্টায় সবাই নতুন সার্ভারে
4. ১–২ সপ্তাহ পুরনোটা ব্যাকআপ হিসেবে রাখুন
