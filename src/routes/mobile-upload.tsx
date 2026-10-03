import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Camera, CheckCircle2, ImagePlus, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/mobile-upload")({
  validateSearch: (s: Record<string, unknown>) => ({ s: typeof s.s === "string" ? s.s : "" }),
  head: () => ({
    meta: [
      { title: "মোবাইল থেকে ছবি আপলোড | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "QR স্ক্যান করে ফোন থেকে ছবি তুলে সরাসরি AI ফটো এডিটরে পাঠান।" },
      { property: "og:title", content: "মোবাইল থেকে ছবি আপলোড" },
      { property: "og:description", content: "ফোন থেকে ছবি সরাসরি কম্পিউটারের ফটো এডিটরে পাঠান।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MobileUpload,
});

async function toJpeg(f: File): Promise<Blob> {
  const img = await createImageBitmap(f);
  const max = 2000, k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.92));
}

function MobileUpload() {
  const { s } = Route.useSearch();
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  const [state, setState] = useState<"idle" | "busy" | "done" | "err">("idle");

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUid(data.user?.id ?? null)); }, []);

  async function send(f?: File) {
    if (!f || !uid || !/^[a-z0-9]{6,40}$/.test(s)) return;
    setState("busy");
    try {
      const blob = await toJpeg(f);
      const { error } = await supabase.storage.from("photo-edits").upload(`${uid}/mobile/${s}.jpg`, blob, { contentType: "image/jpeg", upsert: true });
      setState(error ? "err" : "done");
    } catch { setState("err"); }
  }

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
      {uid === undefined ? <Loader2 className="h-8 w-8 animate-spin" /> : uid === null ? (
        <>
          <p className="text-sm">ছবি পাঠাতে কম্পিউটারের একই অ্যাকাউন্টে লগইন করুন, তারপর আবার QR স্ক্যান করুন।</p>
          <Button asChild><Link to="/auth">লগইন করুন</Link></Button>
        </>
      ) : !s ? <p className="text-sm">QR কোডটি আবার স্ক্যান করুন।</p> : state === "done" ? (
        <>
          <CheckCircle2 className="h-14 w-14 text-primary" />
          <h1 className="text-lg font-bold">ছবি পাঠানো হয়েছে!</h1>
          <p className="text-sm text-muted-foreground">কম্পিউটারের স্ক্রিনে ছবিটি চলে আসবে।</p>
        </>
      ) : (
        <>
          <h1 className="text-lg font-bold">ছবি পাঠান</h1>
          <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-4 font-semibold text-primary-foreground">
            <Camera className="h-5 w-5" />ক্যামেরা দিয়ে ছবি তুলুন
            <input type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => send(e.target.files?.[0])} />
          </label>
          <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-4 font-semibold">
            <ImagePlus className="h-5 w-5" />গ্যালারি থেকে বাছুন
            <input type="file" accept="image/*" className="hidden" onChange={(e) => send(e.target.files?.[0])} />
          </label>
          {state === "busy" && <div className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />পাঠানো হচ্ছে…</div>}
          {state === "err" && <p className="text-sm text-destructive">পাঠানো যায়নি, আবার চেষ্টা করুন।</p>}
        </>
      )}
    </div>
  );
}
