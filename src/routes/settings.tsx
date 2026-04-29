import { createFileRoute } from "@tanstack/react-router";
import { Settings as SettingsIcon, Bell, Shield, Database, Sparkles } from "lucide-react";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function Toggle({ defaultChecked = false }: { defaultChecked?: boolean }) {
  return (
    <label className="relative inline-flex cursor-pointer items-center">
      <input type="checkbox" defaultChecked={defaultChecked} className="peer sr-only" />
      <div className="h-6 w-11 rounded-full bg-muted transition-colors peer-checked:bg-primary peer-focus:ring-2 peer-focus:ring-primary/30 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-md after:transition-transform peer-checked:after:translate-x-5" />
    </label>
  );
}

function Section({ icon: Icon, title, desc, color, children }: { icon: typeof SettingsIcon; title: string; desc: string; color: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
      <div className="flex items-start gap-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${color}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">{desc}</p>
          <div className="mt-4 space-y-3">{children}</div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-4 py-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Configure how VoterIQ behaves.</p>
      </div>

      <Section icon={Sparkles} title="AI Extraction" desc="Tune how the AI parses voter PDFs." color="bg-ai/10 text-ai">
        <Row label="Auto-extract on upload" hint="Run extraction immediately when a PDF is added"><Toggle defaultChecked /></Row>
        <Row label="Detect duplicates" hint="Flag voters with matching NIDs"><Toggle defaultChecked /></Row>
        <Row label="High-accuracy OCR" hint="Slower but better with handwritten forms"><Toggle /></Row>
      </Section>

      <Section icon={Bell} title="Notifications" desc="Stay updated on extractions and uploads." color="bg-warning/15 text-warning-foreground">
        <Row label="Email on completion"><Toggle defaultChecked /></Row>
        <Row label="Weekly summary"><Toggle /></Row>
      </Section>

      <Section icon={Shield} title="Privacy & Security" desc="Manage data handling and access." color="bg-success/10 text-success">
        <Row label="Encrypt stored PDFs" hint="AES-256 at rest"><Toggle defaultChecked /></Row>
        <Row label="Require 2FA for exports"><Toggle /></Row>
      </Section>

      <Section icon={Database} title="Database" desc="Storage and retention." color="bg-primary/10 text-primary">
        <Row label="Retention period" hint="Auto-archive after 12 months">
          <select className="h-9 rounded-md border border-input bg-background px-2 text-sm">
            <option>6 months</option>
            <option>12 months</option>
            <option>24 months</option>
            <option>Never</option>
          </select>
        </Row>
      </Section>
    </div>
  );
}
