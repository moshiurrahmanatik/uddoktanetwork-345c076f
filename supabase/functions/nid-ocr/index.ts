// NID OCR via Lovable AI Gateway (Gemini Vision)
// deno-lint-ignore-file no-explicit-any
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM = `You are an expert at reading Bangladeshi identity documents — including National ID (NID) cards (both old paper NID and Smart NID, front or back) AND Birth Registration Certificates (জন্ম নিবন্ধন সনদ). Extract the requested fields from the image and return ONLY via the function call. Use the script as written on the document (Bangla or English). For a Birth Registration Certificate, put the 17-digit Birth Registration Number into the "nid" field. If a field is not visible or unsure, return empty string.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { images } = await req.json() as { images: string[] };
    if (!images?.length) {
      return new Response(JSON.stringify({ error: "No images" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) throw new Error("LOVABLE_API_KEY missing");

    const userContent: any[] = [
      { type: "text", text: "এই পরিচয়পত্র / জন্মনিবন্ধন সনদের ছবি থেকে তথ্য বের করো।" },
      ...images.map((url) => ({ type: "image_url", image_url: { url } })),
    ];

    const body = {
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: userContent },
      ],
      tools: [{
        type: "function",
        function: {
          name: "extract_nid",
          description: "Return fields read from the NID card.",
          parameters: {
            type: "object",
            properties: {
              name: { type: "string", description: "Full name (নাম)" },
              parent_name: { type: "string", description: "Father or Husband name (পিতা/স্বামীর নাম)" },
              mother_name: { type: "string", description: "Mother name if visible" },
              date_of_birth: { type: "string", description: "DD/MM/YYYY format" },
              nid: { type: "string", description: "NID number digits only" },
              address: { type: "string" },
            },
            required: ["name", "parent_name", "date_of_birth", "nid"],
            additionalProperties: false,
          },
        },
      }],
      tool_choice: { type: "function", function: { name: "extract_nid" } },
    };

    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (r.status === 429) return new Response(JSON.stringify({ error: "অত্যাধিক অনুরোধ। কিছুক্ষণ পরে চেষ্টা করুন।" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (r.status === 402) return new Response(JSON.stringify({ error: "AI ক্রেডিট শেষ। ওয়ার্কস্পেসে ক্রেডিট যোগ করুন।" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (!r.ok) {
      const t = await r.text();
      console.error("AI error", r.status, t);
      return new Response(JSON.stringify({ error: "AI সার্ভার ত্রুটি" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const data = await r.json();
    const call = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!call) throw new Error("No tool call returned");
    const parsed = JSON.parse(call.function.arguments);
    return new Response(JSON.stringify({ data: parsed }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "ত্রুটি" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
