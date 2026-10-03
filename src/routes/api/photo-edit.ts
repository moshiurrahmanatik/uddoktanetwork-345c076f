import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const PRICE = 5;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export const Route = createFileRoute("/api/photo-edit")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
        if (!token) return json({ error: "লগইন প্রয়োজন" }, 401);

        const url = process.env["SUPABASE_URL"]!;
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
        const supabase = createClient(url, key, {
          auth: { persistSession: false },
          global: { headers: { Authorization: `Bearer ${token}` } },
        });
        const { data: userData, error: userErr } = await supabase.auth.getUser(token);
        if (userErr || !userData.user) return json({ error: "লগইন প্রয়োজন" }, 401);

        const form = await request.formData();
        const image = form.get("image");
        const prompt = form.get("prompt");
        const label = String(form.get("label") || "AI ফটো এডিট");
        if (!(image instanceof File) || typeof prompt !== "string" || !prompt.trim()) {
          return json({ error: "ছবি ও নির্দেশনা দরকার" }, 400);
        }
        if (image.size > 8 * 1024 * 1024) return json({ error: "ছবি ৮MB-এর কম হতে হবে" }, 400);

        const { data: wallet } = await supabase
          .from("user_wallets" as any)
          .select("balance")
          .eq("user_id", userData.user.id)
          .maybeSingle();
        if (!wallet || Number((wallet as any).balance) < PRICE) {
          return json({ error: `ব্যালেন্স কম — প্রতি এডিটে ৳${PRICE} লাগে। রিচার্জ করুন।` }, 402);
        }

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return json({ error: "AI সার্ভিস কনফিগার করা নেই" }, 500);

        const upstream = new FormData();
        upstream.set("model", "openai/gpt-image-2.5-sunburst");
        upstream.set("prompt", prompt);
        upstream.set("image", image, image.name || "photo.png");
        upstream.set("size", "1024x1536");
        upstream.set("output_format", "jpeg");

        const res = await fetch("https://ai.gateway.lovable.dev/v1/images/edits", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}` },
          body: upstream,
        });
        if (!res.ok) {
          const text = await res.text();
          console.error("photo-edit upstream", res.status, text.slice(0, 500));
          const msg =
            res.status === 429 ? "এখন অনেক অনুরোধ — একটু পরে চেষ্টা করুন" :
            res.status === 402 ? "AI সার্ভিস সাময়িকভাবে বন্ধ — অ্যাডমিনকে জানান" :
            res.status === 400 ? "এই ছবিটি এডিট করা যায়নি — অন্য ছবি দিয়ে চেষ্টা করুন" :
            "এডিট ব্যর্থ হয়েছে — আবার চেষ্টা করুন";
          return json({ error: msg }, res.status === 429 ? 429 : 502);
        }
        const out = (await res.json()) as { data?: { b64_json?: string }[] };
        const b64 = out.data?.[0]?.b64_json;
        if (!b64) return json({ error: "AI কোনো ছবি ফেরত দেয়নি — অন্য ছবি দিয়ে চেষ্টা করুন" }, 502);

        const { data: charge, error: chErr } = await supabase.rpc("charge_ai_photo" as any, { _note: label });
        if (chErr || !(charge as any)?.ok) {
          return json({ error: "ব্যালেন্স থেকে টাকা কাটা যায়নি — রিচার্জ করুন" }, 402);
        }
        return json({ image: `data:image/jpeg;base64,${b64}`, balance: (charge as any).balance, charged: PRICE });
      },
    },
  },
});
