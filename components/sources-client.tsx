"use client";

import { useState } from "react";
import {
  ArrowDownToLine,
  CheckCircle2,
  CloudUpload,
  DatabaseZap,
  FileSpreadsheet,
  Link2,
  Loader2,
  PlugZap,
  RadioTower,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardData } from "@/components/use-dashboard";
import { parseSignalCsv } from "@/lib/csv";

function label(category: string) {
  return category.split("_").map((part) => part[0]?.toUpperCase() + part.slice(1)).join(" ");
}

export function SourcesClient() {
  const { data, error, loading, refresh } = useDashboardData();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [connectorOpen, setConnectorOpen] = useState(false);
  const [savingConnector, setSavingConnector] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ received: number; accepted: number; duplicates: number; quarantined: number } | null>(null);

  async function startImport() {
    if (!file) {
      toast.error("Choose the CSV dataset first.");
      return;
    }
    setImporting(true);
    setProgress(0);
    setResult(null);
    try {
      const rows = parseSignalCsv(await file.text());
      const startResponse = await fetch("/api/import/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fileName: file.name, total: rows.length, size: file.size }),
      });
      const started = (await startResponse.json()) as { runId?: string; chunkSize?: number; error?: string };
      if (!startResponse.ok || !started.runId) throw new Error(started.error ?? "Import could not be started.");
      const chunkSize = started.chunkSize ?? 200;
      for (let offset = 0; offset < rows.length; offset += chunkSize) {
        const response = await fetch("/api/import/chunk", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ runId: started.runId, offset, rows: rows.slice(offset, offset + chunkSize) }),
        });
        const body = (await response.json()) as { error?: string };
        if (!response.ok) throw new Error(body.error ?? `Chunk at record ${offset + 1} failed.`);
        setProgress(Math.round((Math.min(offset + chunkSize, rows.length) / rows.length) * 95));
      }
      const completeResponse = await fetch("/api/import/complete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ runId: started.runId }),
      });
      const completed = (await completeResponse.json()) as { error?: string; received: number; accepted: number; duplicates: number; quarantined: number };
      if (!completeResponse.ok) throw new Error(completed.error ?? "Import could not be finalized.");
      setProgress(100);
      setResult(completed);
      toast.success(`${completed.received.toLocaleString()} signals processed.`);
      await refresh();
    } catch (importError) {
      toast.error(importError instanceof Error ? importError.message : "Import failed.");
    } finally {
      setImporting(false);
    }
  }

  async function saveConnector(formData: FormData) {
    setSavingConnector(true);
    try {
      const response = await fetch("/api/connectors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: String(formData.get("name") ?? ""),
          category: String(formData.get("category") ?? ""),
          endpoint: String(formData.get("endpoint") ?? ""),
          mode: String(formData.get("mode") ?? ""),
          cadence: String(formData.get("cadence") ?? "manual"),
          authMode: String(formData.get("authMode") ?? "none"),
          secretReference: String(formData.get("secretReference") ?? ""),
        }),
      });
      const body = (await response.json()) as { error?: string; name?: string };
      if (!response.ok) throw new Error(body.error ?? "Connector could not be configured.");
      toast.success(`${body.name} connector configuration saved.`);
      setConnectorOpen(false);
      await refresh();
    } catch (connectorError) {
      toast.error(connectorError instanceof Error ? connectorError.message : "Connector could not be configured.");
    } finally {
      setSavingConnector(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1450px] p-4 sm:p-6 lg:p-8">
      <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_25px_rgb(15_23_42/4%)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge className="border-0 bg-cyan-50 text-[var(--signal-dark)] hover:bg-cyan-50"><DatabaseZap /> Six source categories</Badge>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-slate-950">Bring product evidence into one governed workspace</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">CSV imports are active. Raw files are retained separately from normalized records, and every run is auditable and idempotent.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-slate-950 text-white hover:bg-slate-800"><CloudUpload /> Import CSV</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Import product signals</DialogTitle>
              <DialogDescription>Upload the supplied synthetic fixture or another CSV that follows the same schema.</DialogDescription>
            </DialogHeader>
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
              <label className="block text-sm font-medium text-slate-900" htmlFor="signal-file">CSV dataset</label>
              <Input id="signal-file" type="file" accept=".csv,text/csv" className="mt-2 bg-white" onChange={(event) => setFile(event.target.files?.[0] ?? null)} disabled={importing} />
              <p className="mt-2 text-xs text-slate-500">Maximum 8 MB and 15,000 records. Required columns: external_id, source_category, body.</p>
            </div>
            {importing ? (
              <div className="rounded-xl bg-cyan-50 p-4 text-sm text-[var(--signal-dark)]">
                <div className="flex items-center gap-3"><Loader2 className="size-4 animate-spin" />Validating, deduplicating, classifying, and saving the evidence.</div>
                <div className="mt-3 flex items-center gap-3"><Progress value={progress} className="bg-cyan-100 [&_[data-slot=progress-indicator]]:bg-[var(--signal)]" /><span className="font-medium tabular-nums">{progress}%</span></div>
              </div>
            ) : null}
            {result ? (
              <div className="grid grid-cols-4 gap-2 rounded-xl bg-emerald-50 p-4 text-center">
                {[[result.received, "Received"], [result.accepted, "Accepted"], [result.duplicates, "Duplicates"], [result.quarantined, "Quarantined"]].map(([value, name]) => (
                  <div key={name}><p className="font-semibold tabular-nums text-emerald-900">{Number(value).toLocaleString()}</p><p className="text-xs text-emerald-700">{name}</p></div>
                ))}
              </div>
            ) : null}
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)} disabled={importing}>Close</Button>
              <Button onClick={startImport} disabled={!file || importing} className="bg-slate-950 text-white hover:bg-slate-800">
                {importing ? <Loader2 className="animate-spin" /> : <CloudUpload />}
                Start import
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_25px_rgb(15_23_42/4%)]">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-semibold text-slate-950">Source coverage</h2>
            <p className="mt-1 text-sm text-slate-500">Logical categories remain stable even when the underlying vendor changes.</p>
          </div>
          {loading ? <div className="space-y-3 p-5"><Skeleton className="h-16 bg-slate-200" /><Skeleton className="h-16 bg-slate-200" /><Skeleton className="h-16 bg-slate-200" /></div> : null}
          {error ? <p className="p-5 text-sm text-red-600">{error}</p> : null}
          <div className="divide-y divide-slate-100">
            {data?.sources.map((source) => (
              <div key={source.id} className="flex items-center gap-4 px-5 py-4">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600"><FileSpreadsheet className="size-5" /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-950">{source.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{label(source.category)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums text-slate-950">{Number(source.record_count).toLocaleString()}</p>
                  <p className="text-xs text-slate-500">records</p>
                </div>
                <Badge variant="outline" className={source.status === "ready" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}>{source.status === "ready" ? <CheckCircle2 /> : <Link2 />}{source.status}</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_25px_rgb(15_23_42/4%)]">
            <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-cyan-50 text-[var(--signal-dark)]"><ArrowDownToLine className="size-5" /></div><div><h2 className="font-semibold text-slate-950">Test fixtures</h2><p className="text-sm text-slate-500">Deterministic and safe to share</p></div></div>
            <div className="mt-5 space-y-2">
              <Button asChild variant="outline" className="w-full justify-between bg-white"><a href="/samples/signalflow_10000_signals.csv" download>10,000 product signals <ArrowDownToLine /></a></Button>
              <Button asChild variant="outline" className="w-full justify-between bg-white"><a href="/samples/signalflow_600_labelled_evaluation.csv" download>600 labelled evaluations <ArrowDownToLine /></a></Button>
              <Button asChild variant="ghost" className="w-full justify-between"><a href="/samples/manifest.json" download>Dataset manifest <ArrowDownToLine /></a></Button>
            </div>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_25px_rgb(15_23_42/4%)]">
            <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-violet-50 text-violet-700"><RadioTower className="size-5" /></div><div><h2 className="font-semibold text-slate-950">Live ingestion</h2><p className="text-sm text-slate-500">Connector adapter boundary</p></div></div>
            <p className="mt-4 text-sm leading-6 text-slate-600">Signed webhooks and scheduled REST pulls use the same canonical schema, idempotency keys, checkpoints, and quarantine rules as file imports.</p>
            <Button variant="outline" className="mt-4 w-full bg-white" onClick={() => setConnectorOpen(true)}><PlugZap /> Configure connector</Button>
            {data?.sources.filter((source) => source.input_kind === "connector").length ? <p className="mt-3 text-xs text-slate-500">{data.sources.filter((source) => source.input_kind === "connector").length} connector configuration saved.</p> : null}
          </article>
        </div>
      </section>

      <Dialog open={connectorOpen} onOpenChange={setConnectorOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader><DialogTitle>Configure a live source</DialogTitle><DialogDescription>Save only the runtime secret name here. Secret values remain in the deployment environment.</DialogDescription></DialogHeader>
          <form action={saveConnector} className="space-y-4">
            <div><Label htmlFor="connector-name">Connector name</Label><Input id="connector-name" name="name" className="mt-2" placeholder="Support production webhook" required /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label htmlFor="connector-category">Source category</Label><NativeSelect id="connector-category" name="category" className="mt-2 w-full" defaultValue="support_tickets"><NativeSelectOption value="customer_interviews">Customer interviews</NativeSelectOption><NativeSelectOption value="support_tickets">Support tickets</NativeSelectOption><NativeSelectOption value="surveys_nps">Surveys and NPS</NativeSelectOption><NativeSelectOption value="crm_sales_notes">CRM and sales notes</NativeSelectOption><NativeSelectOption value="app_reviews">App reviews</NativeSelectOption><NativeSelectOption value="issues_analytics">Issues and analytics</NativeSelectOption></NativeSelect></div>
              <div><Label htmlFor="connector-mode">Mode</Label><NativeSelect id="connector-mode" name="mode" className="mt-2 w-full" defaultValue="rest_pull"><NativeSelectOption value="rest_pull">Scheduled REST pull</NativeSelectOption><NativeSelectOption value="webhook">Signed webhook</NativeSelectOption></NativeSelect></div>
            </div>
            <div><Label htmlFor="connector-endpoint">HTTPS endpoint</Label><Input id="connector-endpoint" name="endpoint" type="url" className="mt-2" placeholder="https://internal.example.com/product-signals" required /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label htmlFor="connector-cadence">Sync cadence</Label><NativeSelect id="connector-cadence" name="cadence" className="mt-2 w-full" defaultValue="hourly"><NativeSelectOption value="manual">Manual</NativeSelectOption><NativeSelectOption value="hourly">Hourly</NativeSelectOption><NativeSelectOption value="daily">Daily</NativeSelectOption></NativeSelect></div>
              <div><Label htmlFor="connector-auth">Authentication</Label><NativeSelect id="connector-auth" name="authMode" className="mt-2 w-full" defaultValue="bearer"><NativeSelectOption value="bearer">Bearer token</NativeSelectOption><NativeSelectOption value="api_key">API key</NativeSelectOption><NativeSelectOption value="none">None</NativeSelectOption></NativeSelect></div>
            </div>
            <div><Label htmlFor="connector-secret">Runtime secret name</Label><Input id="connector-secret" name="secretReference" className="mt-2 font-mono" placeholder="SIGNALFLOW_SUPPORT_TOKEN" /><p className="mt-2 text-xs text-slate-500">Do not paste a credential value. The referenced secret is added during deployment.</p></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setConnectorOpen(false)} disabled={savingConnector}>Cancel</Button><Button type="submit" className="bg-slate-950 text-white" disabled={savingConnector}>{savingConnector ? <Loader2 className="animate-spin" /> : <Link2 />} Save configuration</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
