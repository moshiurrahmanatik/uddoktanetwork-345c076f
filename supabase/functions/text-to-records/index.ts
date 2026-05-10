// Convert pasted free-form text into structured records (birth / voter / tax)
// using Lovable AI Gateway (Gemini) function calling.
// deno-lint-ignore-file no-explicit-any
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SCHEMAS: Record<string, any> = {
  birth: {
    name: "extract_birth",
    description: "Extract Bangladeshi birth registration entries from free-form text.",
    item: {
      type: "object",
      properties: {
        name: { type: "string" },
        fatherName: { type: "string" },
        motherName: { type: "string" },
        gender: { type: "string", description: "MALE / FEMALE if available, else empty" },
        brn: { type: "string", description: "Birth Registration Number (17 digits typically)" },
        dateOfBirth: { type: "string", description: "DD/MM/YYYY or YYYY-MM-DD" },
        ward: { type: "string" },
        address: { type: "string" },
      },
      required: ["name"],
    },
  },
  voter: {
    name: "extract_voters",
    description: "Extract voter list entries.",
    item: {
      type: "object",
      properties: {
        name: { type: "string" },
        nid: { type: "string", description: "NID / Voter number digits only" },
        fatherName: { type: "string", description: "Father or Husband name" },
        motherName: { type: "string" },
        dob: { type: "string" },
        occupation: { type: "string" },
        address: { type: "string" },
      },
      required: ["name"],
    },
  },
  tax: {
    name: "extract_tax",
    description: "Extract union tax (holding) records.",
    item: {
      type: "object",
      properties: {
        holding_no: { type: "string" },
        taxpayer_name: { type: "string" },
        father_name: { type: "string", description: "Father / Husband name" },
        address: { type: "string" },
        ward: { type: "string" },
        mobile: { type: "string" },
        nid: { type: "string" },
        total_tax: { type: "number" },
        paid_amount: { type: "number" },
        due_amount: { type: "number" },
        year: { type: "string" },
      },
    },
  },
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { kind, text } = await req.json() as { kind: string; text: string };
    const schema = SCHEMAS[kind];
    if (!schema) {
      return new Response(JSON.stringify({ error: "Unknown kind" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!text || text.trim().length < 5) {
      return new Response(JSON.stringify({ error: "টেক্সট খালি" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) throw new Error("LOVABLE_API_KEY missing");

    const system = `You are an expert at parsing Bangladeshi government records. From the user's free-form text (Bangla / English), extract every distinct ${kind} record. Preserve the original script (Bangla stays Bangla). For numeric fields use numbers (no currency symbols, no commas). If a field is not visible, omit it or return empty string. Skip headers, page numbers, and totals. Return ALL records found via the function call.`;

    const body = {
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: system },
        { role: "user", content: text.slice(0, 60000) },
      ],
      tools: [{
        type: "function",
        function: {
          name: schema.name,
          description: schema.description,
          parameters: {
            type: "object",
            properties: {
              records: { type: "array", items: schema.item },
            },
            required: ["records"],
            additionalProperties: false,
          },
        },
      }],
      tool_choice: { type: "function", function: { name: schema.name } },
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
    const records = Array.isArray(parsed.records) ? parsed.records : [];
    return new Response(JSON.stringify({ records }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "ত্রুটি" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
