// Browser-notification reminders for events.
// - Asks permission on first call.
// - Polls every 60 seconds.
// - Fires once per event per day (tracked in localStorage).
import { eventsStore } from "@/lib/local-events";

const FIRED_KEY = "udc.reminders.fired.v1";

function readFired(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(FIRED_KEY) || "{}"); } catch { return {}; }
}
function writeFired(map: Record<string, string>) {
  localStorage.setItem(FIRED_KEY, JSON.stringify(map));
}

function todayISO() { return new Date().toISOString().slice(0, 10); }
function nowHM() { return new Date().toTimeString().slice(0, 5); }

export async function ensureNotificationPermission(): Promise<boolean> {
  if (typeof Notification === "undefined") return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try { return (await Notification.requestPermission()) === "granted"; } catch { return false; }
}

function fire(title: string, body: string) {
  try { new Notification(title, { body, icon: "/favicon.ico", tag: title }); } catch { /* ignore */ }
}

function check() {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const today = todayISO();
  const hm = nowHM();
  const fired = readFired();
  let changed = false;

  for (const e of eventsStore.list()) {
    if (e.done) continue;
    if (e.date !== today) continue;
    // Fire if no time set (morning reminder) or time has arrived
    const key = `${e.id}:${today}`;
    if (fired[key]) continue;
    if (e.time && e.time > hm) continue; // not yet
    fire(`🔔 ${e.title}`, e.time ? `আজ ${e.time} — ${e.notes ?? ""}` : `আজকের ইভেন্ট${e.notes ? ` — ${e.notes}` : ""}`);
    fired[key] = new Date().toISOString();
    changed = true;
  }

  if (changed) writeFired(fired);
}

let started = false;
export function startReminderLoop() {
  if (started) return;
  started = true;
  // Ask permission silently (no-op if already decided)
  ensureNotificationPermission().catch(() => {});
  check();
  setInterval(check, 60_000);
  // Re-check whenever tab gains focus
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check();
  });
}
