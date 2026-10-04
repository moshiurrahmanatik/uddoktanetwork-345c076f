import { supabase } from "@/integrations/supabase/client";

export type MyFileCat = "ai_photo" | "manual_photo" | "print_media" | "document" | "question" | "ai_template" | "bulk_photo";

export const MY_FILE_CATS: { id: MyFileCat; label: string }[] = [
  { id: "ai_photo", label: "এআই ফটো এডিট" },
  { id: "manual_photo", label: "ম্যানুয়াল এডিট" },
  { id: "print_media", label: "প্রিন্ট মিডিয়া" },
  { id: "document", label: "ডকুমেন্টস" },
  { id: "question", label: "প্রশ্নপত্র" },
  { id: "ai_template", label: "এআই টেমপ্লেট" },
  { id: "bulk_photo", label: "বাল্ক ফটো এডিট" },
];

async function toBlob(src: Blob | string): Promise<Blob> {
  if (typeof src !== "string") return src;
  return (await fetch(src)).blob();
}

/** ফাইলটি "আমার ফাইল"-এ সংরক্ষণ করে — ব্যর্থ হলে চুপচাপ উপেক্ষা করে। */
export async function saveMyFile(category: MyFileCat, title: string, file?: Blob | string | null, html?: string | null) {
  try {
    const { data } = await supabase.auth.getUser();
    const uid = data.user?.id;
    if (!uid) return;
    let storage_path: string | null = null;
    if (file) {
      const blob = await toBlob(file);
      const ext = blob.type.includes("png") ? "png" : "jpg";
      storage_path = `${uid}/${category}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("my-files").upload(storage_path, blob, { contentType: blob.type || "image/jpeg" });
      if (error) return;
    }
    await supabase.from("my_files" as any).insert({ user_id: uid, category, title, storage_path, html: html ?? null } as any);
  } catch {
    /* ignore */
  }
}

export const REEDIT_KEY = "photo_reedit_url";
