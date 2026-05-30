// AI চ্যাটবট সহায়তা — Lovable AI Gateway দিয়ে streaming chat
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `আপনি "উদ্যোক্তা নেটওয়ার্ক" ওয়েবসাইটের একজন বাংলাভাষী সহায়ক।
এই অ্যাপে আছে: জন্ম নিবন্ধন, ভোটার তালিকা, NID OCR, ট্যাক্স ব্যবস্থাপনা,
ভি.জি.এফ. কর্মসূচি, গ্রাহক CRM, দোকান POS, বিক্রয়/খরচ/সাপ্লায়ার,
রিচার্জ, রেফারেল, রিপোর্ট, এবং সেটিংস।
ব্যবহারকারীর প্রশ্নের উত্তর সংক্ষিপ্ত ও বাংলায় দিন। যদি কোনো ফিচার কোথায়
আছে জানতে চায়, সঠিক মেনু/পেজের নাম বলুন। প্রয়োজনে ধাপে ধাপে নির্দেশনা দিন।`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { messages } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY missing" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...(messages || [])],
        stream: true,
      }),
    });

    if (response.status === 429) {
      return new Response(JSON.stringify({ error: "অনুরোধ সীমা পেরিয়েছে, একটু পরে চেষ্টা করুন।" }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (response.status === 402) {
      return new Response(JSON.stringify({ error: "AI ক্রেডিট শেষ। ওয়ার্কস্পেসে রিচার্জ করুন।" }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!response.ok) {
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
