import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/api/public/hooks/storage-cleanup")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Auth via apikey header (anon key) — pg_cron sends this
        const apikey = request.headers.get("apikey") ?? "";
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY ?? "";
        if (!apikey || !expected || apikey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401, headers: { "Content-Type": "application/json" },
          });
        }

        const admin = createClient<Database>(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!,
          { auth: { persistSession: false, autoRefreshToken: false } }
        );

        const { data: pending, error } = await admin
          .from("storage_cleanup_queue")
          .select("id, bucket, path")
          .is("processed_at", null)
          .limit(500);
        if (error) {
          return new Response(JSON.stringify({ error: error.message }), {
            status: 500, headers: { "Content-Type": "application/json" },
          });
        }
        if (!pending || pending.length === 0) {
          return new Response(JSON.stringify({ ok: true, processed: 0, failed: 0 }), {
            headers: { "Content-Type": "application/json" },
          });
        }

        const byBucket = new Map<string, { id: string; path: string }[]>();
        for (const row of pending) {
          const arr = byBucket.get(row.bucket) ?? [];
          arr.push({ id: row.id, path: row.path });
          byBucket.set(row.bucket, arr);
        }

        let processed = 0;
        let failed = 0;
        const okIds: string[] = [];

        for (const [bucket, items] of byBucket.entries()) {
          const chunkSize = 100;
          for (let i = 0; i < items.length; i += chunkSize) {
            const chunk = items.slice(i, i + chunkSize);
            const paths = chunk.map((c) => c.path);
            const { error: rmErr } = await admin.storage.from(bucket).remove(paths);
            if (rmErr) {
              await admin
                .from("storage_cleanup_queue")
                .update({ error: rmErr.message })
                .in("id", chunk.map((c) => c.id));
              failed += chunk.length;
            } else {
              okIds.push(...chunk.map((c) => c.id));
              processed += chunk.length;
            }
          }
        }

        if (okIds.length > 0) {
          await admin.from("storage_cleanup_queue").delete().in("id", okIds);
        }

        return new Response(JSON.stringify({ ok: true, processed, failed }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
