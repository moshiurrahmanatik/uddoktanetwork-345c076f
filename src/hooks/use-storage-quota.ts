import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type StorageStatus = {
  ok: boolean;
  used_bytes: number;
  file_count: number;
  limit_mb: number;
  limit_bytes: number;
  account_type?: string;
};

export function useStorageStatus() {
  const { user } = useAuth();
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase.rpc("get_storage_status");
    if (data) setStatus(data as unknown as StorageStatus);
    setLoading(false);
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  return { status, loading, refresh };
}

export async function checkStorageQuota(sizeBytes: number) {
  const { data, error } = await supabase.rpc("check_storage_quota", { _size_bytes: sizeBytes });
  if (error) return { ok: false as const, error: error.message };
  return data as { ok: boolean; error?: string; used_bytes?: number; limit_bytes?: number; limit_mb?: number; max_mb?: number; admin?: boolean };
}

export function formatBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}
