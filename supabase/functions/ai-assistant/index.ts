// AI assistant chatbot — Lovable AI Gateway (streaming).
// Helps উদ্যোক্তা নেটওয়ার্ক users in Bengali.
// deno-lint-ignore-file no-explicit-any
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT = `তুমি "উদ্যোক্তা সহায়ক" — উদ্যোক্তা নেটওয়ার্ক প্ল্যাটফর্মের একজন সহায়ক AI।

প্ল্যাটফর্মের ফিচার:
- জন্ম নিবন্ধন ও ভোটার তালিকা আপলোড/সার্চ (Excel/PDF)
- NID OCR স্ক্যান
- আবেদন ট্র্যাকিং (জন্ম, NID, সনদ)
- গ্রাহক CRM, দৈনিক হিসাব (লেজার), আয়ের রিপোর্ট
- VGF কর্মসূচি ও বিতরণ
- ইউনিয়ন কর/ট্যাক্স ব্যবস্থাপনা
- কম্পিউটার দোকানের POS (বিক্রি, স্টক, খরচ)
- ওয়ালেট, রিচার্জ, রেফারেল (১০% বোনাস)

নিয়ম:
1. সর্বদা **বাংলায়** উত্তর দাও (ব্যবহারকারী ইংরেজিতে লিখলেও)।
2. সংক্ষিপ্ত, পরিষ্কার ও বন্ধুত্বপূর্ণ থাকো — ৩-৫ লাইনের বেশি না।
3. কোনো নির্দিষ্ট পেজে যাওয়ার পরামর্শ দিলে route নাম বলো (যেমন /dashboard, /birth, /voters, /applications, /shop, /referral, /tax, /vgf, /help)।
4. টেকনিক্যাল details (Supabase, API, কোড) কখনও দেখাবে না।
5. কেউ price/পেমেন্ট জিজ্ঞেস করলে — "রিচার্জ পেজে দেখুন" বলো।
6. সমাধান না জানলে — "সাপোর্টে যোগাযোগ করুন (/support)" বলো।`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI সেবা কনফিগার করা হয়নি" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...(messages ?? []).slice(-12), // keep last 12 turns to limit cost
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "অনেক অনুরোধ — একটু পরে আবার চেষ্টা করুন।" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI ক্রেডিট শেষ — সাপোর্টে যোগাযোগ করুন।" }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error", response.status, t);
      return new Response(JSON.stringify({ error: "AI সেবায় সমস্যা হয়েছে" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e: any) {
    console.error("ai-assistant error", e);
    return new Response(JSON.stringify({ error: e?.message ?? "অজানা ত্রুটি" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
