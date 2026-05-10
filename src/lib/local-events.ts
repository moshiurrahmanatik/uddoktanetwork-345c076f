// Simple localStorage-backed events/calendar store.
export type EventItem = {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  type: "meeting" | "deadline" | "holiday" | "other";
  notes?: string;
  done?: boolean;
};

const KEY = "udc.events.v1";

function read(): EventItem[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
function write(list: EventItem[]) { localStorage.setItem(KEY, JSON.stringify(list)); }

export const eventsStore = {
  list(): EventItem[] {
    return read().sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  },
  add(e: Omit<EventItem, "id">): EventItem {
    const item: EventItem = { ...e, id: crypto.randomUUID() };
    const list = read(); list.push(item); write(list); return item;
  },
  update(id: string, patch: Partial<EventItem>) {
    write(read().map((x) => (x.id === id ? { ...x, ...patch } : x)));
  },
  remove(id: string) { write(read().filter((x) => x.id !== id)); },
  upcoming(limit = 5): EventItem[] {
    const today = new Date().toISOString().slice(0, 10);
    return this.list().filter((e) => !e.done && e.date >= today).slice(0, limit);
  },
};
