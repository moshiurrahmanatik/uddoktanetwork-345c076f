// Simple localStorage-backed notepad store.
export type NoteItem = {
  id: string;
  title: string;
  body: string;
  color?: "default" | "yellow" | "green" | "blue" | "rose";
  pinned?: boolean;
  created_at: string;
  updated_at: string;
};

const KEY = "udc.notes.v1";

function read(): NoteItem[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
function write(list: NoteItem[]) { localStorage.setItem(KEY, JSON.stringify(list)); }

export const notesStore = {
  list(): NoteItem[] {
    return read().sort((a, b) => {
      if ((b.pinned ? 1 : 0) !== (a.pinned ? 1 : 0)) return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      return b.updated_at.localeCompare(a.updated_at);
    });
  },
  add(n: Omit<NoteItem, "id" | "created_at" | "updated_at">): NoteItem {
    const now = new Date().toISOString();
    const item: NoteItem = { ...n, id: crypto.randomUUID(), created_at: now, updated_at: now };
    const list = read(); list.unshift(item); write(list); return item;
  },
  update(id: string, patch: Partial<NoteItem>) {
    write(read().map((x) => (x.id === id ? { ...x, ...patch, updated_at: new Date().toISOString() } : x)));
  },
  remove(id: string) { write(read().filter((x) => x.id !== id)); },
};
