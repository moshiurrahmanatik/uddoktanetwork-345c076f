// Auto document scanner — like Google Drive's "Scan": detects edges,
// crops to the paper/card, deskews, and enhances contrast.
// Uses jscanify + OpenCV.js loaded dynamically from CDN (one-time, cached).

declare global {
  interface Window {
    cv?: any;
    jscanify?: any;
    Module?: any;
  }
}

const OPENCV_URL = "https://docs.opencv.org/4.10.0/opencv.js";
const JSCANIFY_URL = "https://cdn.jsdelivr.net/npm/jscanify@1.3.0/src/jscanify.min.js";

export type ScanStage = "loading" | "reading" | "detecting" | "cropping" | "enhancing" | "done";
export type StageCb = (stage: ScanStage, pct?: number) => void;

let loader: Promise<any> | null = null;

function loadScript(src: string) {
  return new Promise<void>((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) return res();
    const s = document.createElement("script");
    s.src = src; s.async = true;
    s.onload = () => res();
    s.onerror = () => rej(new Error("load failed: " + src));
    document.head.appendChild(s);
  });
}

async function ensureReady(onStage?: StageCb): Promise<any> {
  if (window.jscanify && window.cv && window.cv.Mat) return new window.jscanify();
  onStage?.("loading");
  if (!loader) {
    loader = (async () => {
      await loadScript(OPENCV_URL);
      await new Promise<void>((res) => {
        const start = Date.now();
        const tick = () => {
          if (window.cv && window.cv.Mat) return res();
          if (Date.now() - start > 20000) return res();
          setTimeout(tick, 100);
        };
        tick();
      });
      await loadScript(JSCANIFY_URL);
    })();
  }
  await loader;
  if (!window.jscanify || !window.cv?.Mat) throw new Error("scanner unavailable");
  return new window.jscanify();
}

function fileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); rej(e); };
    img.src = url;
  });
}

function canvasToFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  return new Promise((res) => {
    canvas.toBlob((b) => {
      const blob = b || new Blob();
      res(new File([blob], name, { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
  });
}

function enhance(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const contrast = 1.25;
  const intercept = 128 * (1 - contrast);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.max(0, Math.min(255, d[i] * contrast + intercept));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] * contrast + intercept));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] * contrast + intercept));
  }
  ctx.putImageData(img, 0, 0);
}

export async function autoScanFile(file: File, onStage?: StageCb): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const scanner = await ensureReady(onStage);
    onStage?.("reading");
    const img = await fileToImage(file);
    onStage?.("detecting");
    await new Promise((r) => setTimeout(r, 30));
    onStage?.("cropping");
    const out: HTMLCanvasElement = scanner.extractPaper(img, Math.min(img.width, 1600), Math.min(img.height, 2000));
    if (!out || !out.width) { onStage?.("done"); return file; }
    onStage?.("enhancing");
    enhance(out);
    onStage?.("done");
    return await canvasToFile(out, file.name.replace(/\.[^.]+$/, "") + "-scanned.jpg");
  } catch {
    onStage?.("done");
    return file;
  }
}

export const STAGE_LABEL: Record<ScanStage, string> = {
  loading: "স্ক্যানার লোড হচ্ছে…",
  reading: "ছবি পড়া হচ্ছে…",
  detecting: "কার্ডের প্রান্ত খোঁজা হচ্ছে…",
  cropping: "ক্রপ ও সোজা করা হচ্ছে…",
  enhancing: "ছবি উন্নত করা হচ্ছে…",
  done: "সম্পন্ন",
};
