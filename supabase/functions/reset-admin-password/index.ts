import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async () => {
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
  const { data: list, error: e1 } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (e1) return new Response(JSON.stringify({ error: e1.message }), { status: 500 });
  const u = list.users.find((x) => (x.email ?? "").toLowerCase() === "moshiuratik@gmail.com");
  if (!u) return new Response(JSON.stringify({ error: "user not found" }), { status: 404 });
  const { error } = await admin.auth.admin.updateUserById(u.id, {
    password: "35@atik@782",
    email_confirm: true,
  });
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  return new Response(JSON.stringify({ ok: true, id: u.id }), {
    headers: { "content-type": "application/json" },
  });
});
