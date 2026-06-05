import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

const BASE_URL = "https://uddoktanetwork.com";

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

const ENTRIES: SitemapEntry[] = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/dashboard", changefreq: "weekly", priority: "0.8" },
  { path: "/workspace", changefreq: "weekly", priority: "0.7" },
  { path: "/birth", changefreq: "weekly", priority: "0.8" },
  { path: "/voters", changefreq: "weekly", priority: "0.8" },
  { path: "/applications", changefreq: "weekly", priority: "0.8" },
  { path: "/customers", changefreq: "weekly", priority: "0.8" },
  { path: "/ledger", changefreq: "weekly", priority: "0.8" },
  { path: "/reports", changefreq: "weekly", priority: "0.8" },
  { path: "/tax", changefreq: "weekly", priority: "0.7" },
  { path: "/vgf", changefreq: "weekly", priority: "0.7" },
  { path: "/services", changefreq: "monthly", priority: "0.7" },
  { path: "/shop", changefreq: "weekly", priority: "0.7" },
  { path: "/freelancer", changefreq: "weekly", priority: "0.7" },
  { path: "/freelancer/projects", changefreq: "weekly", priority: "0.6" },
  { path: "/freelancer/clients", changefreq: "weekly", priority: "0.6" },
  { path: "/freelancer/invoices", changefreq: "weekly", priority: "0.6" },
  { path: "/freelancer/time", changefreq: "weekly", priority: "0.6" },
  { path: "/notes", changefreq: "monthly", priority: "0.5" },
  { path: "/events", changefreq: "monthly", priority: "0.5" },
  { path: "/tools", changefreq: "monthly", priority: "0.5" },
  { path: "/help", changefreq: "monthly", priority: "0.7" },
  { path: "/support", changefreq: "monthly", priority: "0.6" },
  { path: "/contact", changefreq: "monthly", priority: "0.6" },
  { path: "/about-developer", changefreq: "monthly", priority: "0.5" },
  { path: "/auth", changefreq: "yearly", priority: "0.4" },
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const urls = ENTRIES.map((e) =>
          [
            `  <url>`,
            `    <loc>${BASE_URL}${e.path}</loc>`,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ].filter(Boolean).join("\n"),
        );
        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
