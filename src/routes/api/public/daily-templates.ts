import { createFileRoute } from "@tanstack/react-router";

// প্রতিদিন ২টি নতুন প্রিন্ট মিডিয়া টেমপ্লেট AI দিয়ে বানিয়ে পোস্ট করে।
// pg_cron → এই রুট (HTTP)। সুরক্ষা: x-cron-secret হেডার।
// সীমা: প্রতি রানে ঠিক ২টি; লক, আইডেমপোটেন্সি ও 402/403 পজ-গার্ড আছে।

const GW = "https://ai.gateway.lovable.dev/v1";
const BUCKET = "print-templates";
const LOCK_KEY = "print_tpl_job";
const LOCK_MINUTES = 10;

const IDEAS: { title: string; category: string; prompt: string }[] = [
  { title: "ভিজিটিং কার্ড", category: "ভিজিটিং কার্ড", prompt: "Professional Bengali business card template, front and back side by side, modern color scheme, placeholder name and contact text in Bengali, clean print-ready flat mockup" },
  { title: "সিভি / রিজিউমে", category: "সিভি", prompt: "Modern one-page CV resume template A4, fresh color scheme, photo placeholder, sections for experience education skills, clean professional flat mockup" },
  { title: "সম্মাননা সনদ", category: "সার্টিফিকেট", prompt: "Elegant Bengali certificate of appreciation template, ornate border frame, award ribbon seal, formal print design, flat mockup" },
  { title: "লেটারহেড প্যাড", category: "লেটারহেড", prompt: "Corporate letterhead template A4, colorful geometric header and footer, logo placeholder, minimal professional print design, flat mockup" },
  { title: "স্মরণিকা পোস্টার", category: "পোস্টার", prompt: "Bengali memorial poster (smaranika) template, elegant dark floral border, photo placeholder frame, respectful black white gold, print-ready flat mockup" },
  { title: "ওয়াল ক্যালেন্ডার", category: "ক্যালেন্ডার", prompt: "Bengali wall calendar single month template, festive header, clean date grid with Bengali dates, logo space, professional print design, flat mockup" },
  { title: "অফিসিয়াল নোটিশ", category: "নোটিশ", prompt: "Bengali official office notice template A4, formal header with logo placeholder, reference and date fields, bordered document, clean print design, flat mockup" },
  { title: "ক্যাশ মেমো / চালান", category: "ক্যাশ মেমো", prompt: "Bengali cash memo invoice template A5, bright color scheme, item table rows, total section, shop header with logo placeholder, clean print design, flat mockup" },
  { title: "ম্যারেজ কার্ড", category: "আমন্ত্রণপত্র", prompt: "Bengali wedding invitation card template, elegant floral design, red and gold, placeholder names in Bengali, festive print-ready flat mockup" },
  { title: "ঈদ শুভেচ্ছা পোস্টার", category: "পোস্টার", prompt: "Bengali Eid greeting poster template, crescent moon and mosque silhouette, elegant green gold design, print-ready flat mockup" },
  { title: "মেনু কার্ড", category: "মেনু", prompt: "Restaurant menu card template A4, Bengali food items list layout, appetizing color scheme, price column, clean print design, flat mockup" },
  { title: "প্রাইস লিস্ট", category: "প্রাইস লিস্ট", prompt: "Service price list template A4, Bengali computer/printing shop style, neat table with dotted leaders, bold header, clean print design, flat mockup" },
  { title: "স্টুডেন্ট আইডি কার্ড", category: "আইডি কার্ড", prompt: "Student ID card template, front and back, photo placeholder, Bengali school name header, barcode area, clean print-ready flat mockup" },
  { title: "দোকানের সাইনবোর্ড", category: "সাইনবোর্ড", prompt: "Bengali shop signboard banner template, wide layout, bold Bengali shop name placeholder, vibrant colors, print-ready flat mockup" },
];

async function genImage(prompt: string, apiKey: string): Promise<{ b64?: string; status: number }> {
  const res = await fetch(`${GW}/images/generations`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "openai/gpt-image-2.5-sunburst", prompt, size: "1024x1536", n: 1 }),
  });
  if (!res.ok) return { status: res.status };
  const j = await res.json();
  const b64 = j?.data?.[0]?.b64_json as string | undefined;
  return { b64, status: 200 };
}

export const Route = createFileRoute("/api/public/daily-templates")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["CRON_SECRET"];
        if (!secret || request.headers.get("x-cron-secret") !== secret) {
          return Response.json({ error: "unauthorized" }, { status: 401 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // পজ-গার্ড + সিঙ্গেল-ফ্লাইট লক
        const { data: lockRow } = await supabaseAdmin.from("app_settings").select("value").eq("key", LOCK_KEY).maybeSingle();
        const lock = (lockRow?.value || {}) as { locked_until?: string; paused?: boolean; reason?: string };
        if (lock.paused) return Response.json({ ok: false, paused: true, reason: lock.reason }, { status: 200 });
        if (lock.locked_until && new Date(lock.locked_until) > new Date()) {
          return Response.json({ ok: false, locked: true }, { status: 200 });
        }
        const setLock = (v: object) =>
          supabaseAdmin.from("app_settings").upsert({ key: LOCK_KEY, value: v as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
        await setLock({ locked_until: new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() });

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) { await setLock({ paused: true, reason: "LOVABLE_API_KEY missing" }); return Response.json({ error: "no api key" }, { status: 500 }); }

        const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
        const dayIdx = Math.floor(Date.now() / 86400000);
        const picks = [IDEAS[dayIdx % IDEAS.length], IDEAS[(dayIdx * 7 + 3) % IDEAS.length]];
        const made: string[] = [];

        try {
          for (let i = 0; i < picks.length; i++) {
            const idea = picks[i];
            const path = `auto/${today}-${i + 1}.jpg`;

            // আইডেমপোটেন্সি: আজকের এই স্লট আগে বানানো হলে স্কিপ
            const { data: existing } = await supabaseAdmin.from("print_templates").select("id").eq("storage_path", path).maybeSingle();
            if (existing) { made.push(path + " (skip)"); continue; }

            const { b64, status } = await genImage(idea.prompt, apiKey);
            if (status === 402 || status === 403) {
              await setLock({ paused: true, reason: `AI gateway ${status}` });
              return Response.json({ ok: false, paused: true, status }, { status: 200 });
            }
            if (!b64) {
              if (status === 429) return Response.json({ ok: false, rateLimited: true }, { status: 200 }); // পরের রানে আবার
              continue;
            }

            const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
            const { error: upErr } = await supabaseAdmin.storage.from(BUCKET).upload(path, bytes, { contentType: "image/jpeg" });
            if (upErr) continue;

            await supabaseAdmin.from("print_templates").insert({
              title: `${idea.title} — ${today}`,
              category: idea.category,
              image_url: path,
              storage_path: path,
              price: 0,
            });
            made.push(path);
          }
        } finally {
          const { data: cur } = await supabaseAdmin.from("app_settings").select("value").eq("key", LOCK_KEY).maybeSingle();
          const cv = (cur?.value || {}) as { paused?: boolean };
          if (!cv.paused) await setLock({});
        }

        return Response.json({ ok: true, made });
      },
      GET: async ({ request }) => {
        // হেলথ চেক: সিক্রেট ছাড়া শুধু স্ট্যাটাস
        const secret = process.env["CRON_SECRET"];
        if (secret && request.headers.get("x-cron-secret") === secret) {
          return Response.json({ status: "ready" });
        }
        return Response.json({ status: "ok" });
      },
    },
  },
});
