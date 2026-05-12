import { useEffect, useState } from "react";
import { PlayCircle, ExternalLink, Video } from "lucide-react";
import { getSetting } from "@/lib/app-settings";

export type TutorialVideo = {
  id: string;
  title: string;
  description?: string;
  youtube_id?: string; // e.g. "dQw4w9WgXcQ"
  url?: string; // generic url fallback
  duration?: string;
  category?: string;
};

export const DEFAULT_TUTORIALS: TutorialVideo[] = [];

let cached: TutorialVideo[] | null = null;
export function clearTutorialsCache() { cached = null; }

export function useTutorials() {
  const [list, setList] = useState<TutorialVideo[] | null>(cached);
  useEffect(() => {
    let alive = true;
    (async () => {
      if (cached) { setList(cached); return; }
      const v = await getSetting<TutorialVideo[]>("tutorial_videos");
      cached = Array.isArray(v) ? v : DEFAULT_TUTORIALS;
      if (alive) setList(cached);
    })();
    return () => { alive = false; };
  }, []);
  return list;
}

function ytThumb(id: string) {
  return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
}

export function TutorialVideos() {
  const videos = useTutorials();
  if (!videos) return null;
  if (videos.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-border bg-muted/20 p-6 text-center">
        <Video className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
        <h3 className="text-sm font-semibold">ভিডিও টিউটোরিয়াল শীঘ্রই আসছে</h3>
        <p className="mt-1 text-xs text-muted-foreground">এডমিন প্যানেল থেকে টিউটোরিয়াল ভিডিও যুক্ত করা যাবে।</p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
        <PlayCircle className="h-5 w-5 text-primary" /> ভিডিও টিউটোরিয়াল
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((v) => {
          const href = v.youtube_id ? `https://www.youtube.com/watch?v=${v.youtube_id}` : v.url || "#";
          const thumb = v.youtube_id ? ytThumb(v.youtube_id) : null;
          return (
            <a
              key={v.id}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="group overflow-hidden rounded-xl border border-border bg-background transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-elegant"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-muted">
                {thumb ? (
                  <img src={thumb} alt={v.title} className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center"><Video className="h-10 w-10 text-muted-foreground" /></div>
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
                  <PlayCircle className="h-12 w-12 text-white drop-shadow-lg" />
                </div>
                {v.duration && (
                  <span className="absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">{v.duration}</span>
                )}
              </div>
              <div className="p-3">
                {v.category && <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-primary">{v.category}</div>}
                <div className="line-clamp-2 text-sm font-semibold">{v.title}</div>
                {v.description && <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{v.description}</div>}
                <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                  দেখুন <ExternalLink className="h-3 w-3" />
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
