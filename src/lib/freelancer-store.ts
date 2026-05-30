// LocalStorage-based store for freelancer accounts.
// Keeps everything client-side to save credits & avoid extra DB tables.

export type FClient = {
  id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  country?: string;
  notes?: string;
  created_at: string;
};

export type FProjectStatus = "active" | "paused" | "completed" | "cancelled";
export type FProject = {
  id: string;
  client_id?: string;
  title: string;
  description?: string;
  status: FProjectStatus;
  hourly_rate?: number;       // USD or BDT — currency below
  currency?: "USD" | "BDT" | "EUR";
  budget?: number;
  deadline?: string;          // ISO date
  created_at: string;
};

export type FInvoiceStatus = "draft" | "sent" | "paid" | "overdue";
export type FInvoiceItem = { description: string; quantity: number; rate: number };
export type FInvoice = {
  id: string;
  number: string;
  client_id?: string;
  project_id?: string;
  items: FInvoiceItem[];
  currency: "USD" | "BDT" | "EUR";
  tax_percent?: number;
  status: FInvoiceStatus;
  issue_date: string;
  due_date?: string;
  paid_at?: string;
  payment_method?: string;
  notes?: string;
  created_at: string;
};

export type FTimeEntry = {
  id: string;
  project_id?: string;
  task: string;
  started_at: string;
  ended_at?: string;
  minutes: number;
  billable: boolean;
  created_at: string;
};

const KEY = "udc.freelancer.v1";

type Bag = {
  clients: FClient[];
  projects: FProject[];
  invoices: FInvoice[];
  time: FTimeEntry[];
};

function read(): Bag {
  if (typeof window === "undefined") return { clients: [], projects: [], invoices: [], time: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    return {
      clients: raw.clients ?? [],
      projects: raw.projects ?? [],
      invoices: raw.invoices ?? [],
      time: raw.time ?? [],
    };
  } catch {
    return { clients: [], projects: [], invoices: [], time: [] };
  }
}
function write(b: Bag) { localStorage.setItem(KEY, JSON.stringify(b)); window.dispatchEvent(new Event("freelancer:change")); }

export const freelancerStore = {
  all() { return read(); },

  // Clients
  addClient(c: Omit<FClient, "id" | "created_at">) {
    const b = read();
    const item: FClient = { ...c, id: crypto.randomUUID(), created_at: new Date().toISOString() };
    b.clients.unshift(item); write(b); return item;
  },
  updateClient(id: string, patch: Partial<FClient>) {
    const b = read(); b.clients = b.clients.map((x) => (x.id === id ? { ...x, ...patch } : x)); write(b);
  },
  removeClient(id: string) {
    const b = read(); b.clients = b.clients.filter((x) => x.id !== id); write(b);
  },

  // Projects
  addProject(p: Omit<FProject, "id" | "created_at">) {
    const b = read();
    const item: FProject = { ...p, id: crypto.randomUUID(), created_at: new Date().toISOString() };
    b.projects.unshift(item); write(b); return item;
  },
  updateProject(id: string, patch: Partial<FProject>) {
    const b = read(); b.projects = b.projects.map((x) => (x.id === id ? { ...x, ...patch } : x)); write(b);
  },
  removeProject(id: string) {
    const b = read(); b.projects = b.projects.filter((x) => x.id !== id); write(b);
  },

  // Invoices
  addInvoice(i: Omit<FInvoice, "id" | "created_at">) {
    const b = read();
    const item: FInvoice = { ...i, id: crypto.randomUUID(), created_at: new Date().toISOString() };
    b.invoices.unshift(item); write(b); return item;
  },
  updateInvoice(id: string, patch: Partial<FInvoice>) {
    const b = read(); b.invoices = b.invoices.map((x) => (x.id === id ? { ...x, ...patch } : x)); write(b);
  },
  removeInvoice(id: string) {
    const b = read(); b.invoices = b.invoices.filter((x) => x.id !== id); write(b);
  },

  // Time
  addTime(t: Omit<FTimeEntry, "id" | "created_at">) {
    const b = read();
    const item: FTimeEntry = { ...t, id: crypto.randomUUID(), created_at: new Date().toISOString() };
    b.time.unshift(item); write(b); return item;
  },
  removeTime(id: string) {
    const b = read(); b.time = b.time.filter((x) => x.id !== id); write(b);
  },
};

export function invoiceTotal(inv: FInvoice) {
  const sub = inv.items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.rate) || 0), 0);
  const tax = sub * ((Number(inv.tax_percent) || 0) / 100);
  return { subtotal: sub, tax, total: sub + tax };
}

import { useEffect, useState } from "react";
export function useFreelancerData() {
  const [data, setData] = useState<Bag>(() => read());
  useEffect(() => {
    const fn = () => setData(read());
    window.addEventListener("freelancer:change", fn);
    window.addEventListener("storage", fn);
    return () => {
      window.removeEventListener("freelancer:change", fn);
      window.removeEventListener("storage", fn);
    };
  }, []);
  return data;
}
