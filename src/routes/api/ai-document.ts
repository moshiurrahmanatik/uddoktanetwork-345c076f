import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const PRICE = 1;
const GW = "https://ai.gateway.lovable.dev/v1";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const BASE = `You produce printable A4 documents as clean HTML fragments (no <html>, <head>, <body>, no markdown fences, no scripts, no external images).
Use semantic tags: h1-h3, p, ul/ol, table (with border="1" style="border-collapse:collapse;width:100%"), strong, br. Inline styles allowed for alignment only.
Write in the same language as the user's request or the source (Bengali by default). Keep official Bangladeshi formatting conventions where relevant. Output ONLY the HTML.`;

const MODES: Record<string, { need: "text" | "image" | "either"; label: string; instr: string }> = {
  create: { need: "text", label: "ডকুমেন্ট তৈরি", instr: "Write the complete document the user describes (application, letter, certificate, agreement, notice, CV, etc.), professionally formatted, with placeholders like ........ for unknown details." },
  image: { need: "image", label: "ইমেজ থেকে ডকুমেন্ট", instr: "Transcribe ALL text from the image exactly, preserving structure, headings, tables and layout as closely as possible. Do not invent content. Follow any extra user instructions." },
  restore: { need: "image", label: "পুরনো ডকুমেন্ট রিস্টোর", instr: "The image is an old, faded or damaged document. Read it carefully, reconstruct the text faithfully (infer only obviously damaged characters), and re-type it as a clean, well-formatted document matching the original layout." },
  question: { need: "image", label: "হাতে লেখা প্রশ্নপত্র", instr: "The image is a handwritten exam question paper. Convert it into a neatly typed question paper: centered header (institution, exam name, class, subject, full marks, time if present), numbered questions with marks aligned right, sub-questions as (ক)/(খ) or (a)/(b) as in the source. Keep wording exact." },
};

async function authed(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const supabase = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data } = await supabase.auth.getUser(token);
  return data.user ? { supabase, user: data.user } : null;
}

function errMsg(status: number) {
  return status === 429 ? "এখন অনেক অনুরোধ — একটু পরে চেষ্টা করুন"
    : status === 402 ? "AI সার্ভিস সাময়িকভাবে বন্ধ — অ্যাডমিনকে জানান"
    : status === 400 ? "এই ফাইলটি পড়া যায়নি — অন্য ছবি দিয়ে চেষ্টা করুন"
    : "তৈরি ব্যর্থ হয়েছে — আবার চেষ্টা করুন";
}

export const Route = createFileRoute("/api/ai-document")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const a = await authed(request);
        if (!a) return json({ error: "লগইন প্রয়োজন" }, 401);
        const { supabase, user } = a;

        const form = await request.formData();
        const mode = String(form.get("mode") || "create");
        const output = String(form.get("output") || "text"); // text | image (restore only)
        const prompt = String(form.get("prompt") || "").slice(0, 4000);
        const image = form.get("image");
        const m = MODES[mode];
        if (!m) return json({ error: "ভুল অপশন" }, 400);
        const hasImg = image instanceof File && image.size > 0;
        if (m.need === "text" && !prompt.trim()) return json({ error: "কী ডকুমেন্ট চান লিখুন" }, 400);
        if (m.need === "image" && !hasImg) return json({ error: "ছবি আপলোড করুন" }, 400);
        if (hasImg && (image as File).size > 8 * 1024 * 1024) return json({ error: "ছবি ৮MB-এর কম হতে হবে" }, 400);

        const { data: wallet } = await supabase.from("user_wallets" as any).select("balance").eq("user_id", user.id).maybeSingle();
        if (!wallet || Number((wallet as any).balance) < PRICE) {
          return json({ error: `ব্যালেন্স কম — প্রতি কাজে ৳${PRICE} লাগে। রিচার্জ করুন।` }, 402);
        }
        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return json({ error: "AI সার্ভিস কনফিগার করা নেই" }, 500);

        let result: { html?: string; image?: string } = {};

        if (mode === "restore" && output === "image") {
          const up = new FormData();
          up.set("model", "openai/gpt-image-2.5-sunburst");
          up.set("prompt", `Restore this old document photo: remove stains, creases, tears, yellowing and noise; flatten and straighten the page; make the background clean white and text crisp dark and fully legible. Do not change any words or layout. ${prompt}`);
          up.set("image", image as File, (image as File).name || "doc.png");
          up.set("size", "1024x1536");
          up.set("output_format", "jpeg");
          const res = await fetch(`${GW}/images/edits`, { method: "POST", headers: { Authorization: `Bearer ${apiKey}` }, body: up });
          if (!res.ok) { console.error("ai-doc img", res.status, (await res.text()).slice(0, 400)); return json({ error: errMsg(res.status) }, res.status === 429 ? 429 : 502); }
          const out = (await res.json()) as { data?: { b64_json?: string }[] };
          const b64 = out.data?.[0]?.b64_json;
          if (!b64) return json({ error: "AI কোনো ছবি ফেরত দেয়নি" }, 502);
          result.image = `data:image/jpeg;base64,${b64}`;
        } else {
          const content: any[] = [{ type: "input_text", text: `${m.instr}\n\nUser request / extra instructions: ${prompt || "(none)"}` }];
          if (hasImg) {
            const f = image as File;
            const buf = new Uint8Array(await f.arrayBuffer());
            let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
            content.push({ type: "input_image", image_url: `data:${f.type || "image/jpeg"};base64,${btoa(bin)}` });
          }
          const res = await fetch(`${GW}/responses`, {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({ model: "openai/gpt-6-astra", instructions: BASE, input: [{ role: "user", content }] }),
          });
          if (!res.ok) { console.error("ai-doc text", res.status, (await res.text()).slice(0, 400)); return json({ error: errMsg(res.status) }, res.status === 429 ? 429 : 502); }
          const out: any = await res.json();
          let text: string = out.output_text || "";
          if (!text && Array.isArray(out.output)) {
            for (const o of out.output) for (const c of o.content || []) if (c.type === "output_text") text += c.text;
          }
          text = text.replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "").replace(/<script[\s\S]*?<\/script>/gi, "").trim();
          if (!text) return json({ error: "AI কোনো লেখা ফেরত দেয়নি — আবার চেষ্টা করুন" }, 502);
          result.html = text;
        }

        const { data: charge, error: chErr } = await supabase.rpc("charge_ai_photo" as any, { _note: `AI ডকুমেন্ট: ${m.label}` });
        if (chErr || !(charge as any)?.ok) return json({ error: "ব্যালেন্স থেকে টাকা কাটা যায়নি — রিচার্জ করুন" }, 402);

        try {
          const { data: sale } = await supabase.from("shop_sales" as any).insert({
            user_id: user.id, sale_date: new Date().toISOString().slice(0, 10), customer_name: null,
            subtotal: PRICE, discount: 0, total: PRICE, paid: PRICE, due: 0, payment_method: "wallet", notes: `AI ডকুমেন্ট: ${m.label}`,
          } as any).select("id").single();
          if ((sale as any)?.id) await supabase.from("shop_sale_items" as any).insert({
            sale_id: (sale as any).id, user_id: user.id, product_id: null, product_name: "AI ডকুমেন্ট", quantity: 1, unit_price: PRICE, line_total: PRICE,
          } as any);
        } catch (e) { console.error("ai-doc sale log", e); }

        return json({ ...result, balance: (charge as any).balance, charged: PRICE });
      },
    },
  },
});
