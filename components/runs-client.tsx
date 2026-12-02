"use client";

import { Activity, AlertTriangle, CheckCircle2, Clock3, FileWarning, Loader2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDashboardData } from "@/components/use-dashboard";

const statusStyle: Record<string, string> = {
  completed: "border-emerald-200 bg-emerald-50 text-emerald-700",
  partial: "border-amber-200 bg-amber-50 text-amber-700",
  failed: "border-red-200 bg-red-50 text-red-700",
  processing: "border-blue-200 bg-blue-50 text-blue-700",
  queued: "border-slate-200 bg-slate-50 text-slate-700",
};

export function RunsClient() {
  const { data, error, loading } = useDashboardData();
  if (loading) return <main className="mx-auto w-full max-w-[1450px] p-8"><Skeleton className="h-[500px] bg-slate-200" /></main>;
  if (error || !data) return <main className="p-8 text-sm text-red-600">{error ?? "Workspace unavailable."}</main>;

  const totalReceived = data.runs.reduce((sum, run) => sum + Number(run.received_count), 0);
  const totalFailed = data.runs.reduce((sum, run) => sum + Number(run.failed_count) + Number(run.quarantined_count), 0);

  return (
    <main className="mx-auto w-full max-w-[1450px] p-4 sm:p-6 lg:p-8">
      <section className="mb-5 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Runs", value: data.runs.length, detail: "Recorded imports", icon: Activity },
          { label: "Records received", value: totalReceived.toLocaleString(), detail: "Across visible runs", icon: CheckCircle2 },
          { label: "Needs attention", value: totalFailed.toLocaleString(), detail: "Quarantined or failed", icon: AlertTriangle },
        ].map((metric) => <article key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_25px_rgb(15_23_42/4%)]"><div className="flex items-start justify-between"><div><p className="text-sm text-slate-500">{metric.label}</p><p className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-slate-950">{metric.value}</p></div><div className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-600"><metric.icon className="size-5" /></div></div><p className="mt-3 text-sm text-slate-500">{metric.detail}</p></article>)}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_25px_rgb(15_23_42/4%)]">
        <div className="border-b border-slate-200 px-5 py-4"><h1 className="font-semibold text-slate-950">Processing history</h1><p className="mt-1 text-sm text-slate-500">Every run reconciles accepted, duplicate, quarantined, and failed records.</p></div>
        <Table>
          <TableHeader><TableRow className="bg-slate-50/70 hover:bg-slate-50/70"><TableHead className="px-5">Dataset</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Received</TableHead><TableHead className="text-right">Accepted</TableHead><TableHead className="text-right">Duplicates</TableHead><TableHead className="text-right">Quarantined</TableHead><TableHead className="px-5">Created</TableHead></TableRow></TableHeader>
          <TableBody>
            {data.runs.map((run) => {
              const accounted = Number(run.accepted_count) + Number(run.duplicate_count) + Number(run.quarantined_count) + Number(run.failed_count);
              const coverage = run.received_count ? Math.min(100, Math.round((accounted / run.received_count) * 100)) : 0;
              return <TableRow key={run.id}><TableCell className="px-5 py-4"><div className="flex items-center gap-3"><div className="grid size-9 place-items-center rounded-lg bg-slate-100 text-slate-600">{run.status === "processing" ? <Loader2 className="size-4 animate-spin" /> : <FileWarning className="size-4" />}</div><div><p className="font-medium text-slate-900">{run.file_name ?? "Manual ingestion"}</p><div className="mt-2 w-44"><Progress value={coverage} className="h-1.5 bg-slate-200 [&_[data-slot=progress-indicator]]:bg-[var(--signal)]" /></div></div></div></TableCell><TableCell><Badge variant="outline" className={statusStyle[run.status] ?? statusStyle.queued}>{run.status.replace("_", " ")}</Badge></TableCell><TableCell className="text-right tabular-nums">{Number(run.received_count).toLocaleString()}</TableCell><TableCell className="text-right tabular-nums">{Number(run.accepted_count).toLocaleString()}</TableCell><TableCell className="text-right tabular-nums">{Number(run.duplicate_count).toLocaleString()}</TableCell><TableCell className="text-right tabular-nums">{Number(run.quarantined_count).toLocaleString()}</TableCell><TableCell className="px-5 text-sm text-slate-500"><span className="inline-flex items-center gap-2"><Clock3 className="size-3.5" />{new Date(run.created_at).toLocaleString()}</span></TableCell></TableRow>;
            })}
          </TableBody>
        </Table>
        {data.runs.length === 0 ? <div className="grid min-h-72 place-items-center p-8 text-center"><div><p className="font-medium text-slate-900">No processing runs yet</p><p className="mt-1 text-sm text-slate-500">Import the supplied 10,000-record fixture from Sources.</p></div></div> : null}
      </section>
    </main>
  );
}
