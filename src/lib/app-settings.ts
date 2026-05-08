import { supabase } from "@/integrations/supabase/client";

export async function getSetting<T = unknown>(key: string): Promise<T | null> {
  const { data, error } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  if (error || !data) return null;
  return data.value as T;
}

export async function setSetting(key: string, value: unknown) {
  const { error } = await supabase
    .from("app_settings")
    .upsert({ key, value: value as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw error;
}

export async function uploadDeveloperPhoto(file: File): Promise<string> {
  const ext = file.name.split(".").pop() || "jpg";
  const path = `developer/photo-${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from("developer-assets")
    .upload(path, file, { upsert: true, contentType: file.type });
  if (upErr) throw upErr;
  const { data } = supabase.storage.from("developer-assets").getPublicUrl(path);
  await setSetting("developer_photo_url", { url: data.publicUrl });
  return data.publicUrl;
}
