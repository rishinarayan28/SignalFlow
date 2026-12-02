"use client";

import { useState } from "react";
import { ArrowDownToLine, CheckCircle2, FlaskConical, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

type Metric = { theme: string; support: number; precision: number; recall: number; f1: number };
type Result = { id: string; status: "passed" | "failed"; sampleCount: number; agreement: number; lockedAgreement: number; macroF1: number; lockedTotal: number; themeMetrics: Metric[] };

export function EvaluationClient() {
  const { data, error, loading, refresh } = useDashboardData();
  const [file, setFile] = useState<File | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function runEvaluation() {
    if (!file) return toast.error("Choose the 600-label evaluation CSV.");
    setRunning(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/evaluate", { method: "POST", body: form });
      const body = (await response.json()) as Result & { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Evaluation failed.");
      setResult(body);
      toast[body.status === "passed" ? "success" : "warning"](`Locked-test agreement: ${Math.round(body.lockedAgreement * 100)}%.`);
      await refresh();
    } catch (evaluationError) {
      toast.error(evaluationError instanceof Error ? evaluationError.message : "Evaluation failed.");
    } finally {
      setRunning(false);
    }
  }

  if (loading) return <main className="mx-auto w-full max-w-[1450px] p-8"><Skeleton className="h-[560px] bg-slate-200" /></main>;
  if (error || !data) return <main className="p-8 text-sm text-red-600">{error ?? "Workspace unavailable."}</main>;
  const latest = result ?? (data.evaluations[0] ? { ...data.evaluations[0], lockedAgreement: data.evaluations[0].agreement, macroF1: data.evaluations[0].macro_f1, sampleCount: data.evaluations[0].sample_count, themeMetrics: [], lockedTotal: 0 } as Result : null);

  return (
    <main className="mx-auto w-full max-w-[1450px] p-4 sm:p-6 lg:p-8">
      <section className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_25px_rgb(15_23_42/4%)]">
          <div className="flex items-center gap-3"><div className="grid size-11 place-items-center rounded-xl bg-violet-50 text-violet-700"><FlaskConical className="size-5" /></div><div><h1 className="font-semibold text-slate-950">Run the locked quality gate</h1><p className="mt-1 text-sm text-slate-500">Deterministic configuration · no external model key</p></div></div>
          <p className="mt-5 text-sm leading-6 text-slate-600">The fixture is balanced across 12 themes and split into training, development, and locked-test records. Evaluation never tunes on the locked split.</p>
          <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4"><label htmlFor="evaluation-file" className="text-sm font-medium text-slate-900">Labelled CSV</label><Input id="evaluation-file" type="file" accept=".csv,text/csv" className="mt-2 bg-white" onChange={(event) => setFile(event.target.files?.[0] ?? null)} disabled={running} /><p className="mt-2 text-xs text-slate-500">Requires body, primary_theme, and split columns with at least 600 records.</p></div>
          <div className="mt-4 grid grid-cols-2 gap-2"><Button asChild variant="outline" className="bg-white"><a href="/samples/signalflow_600_labelled_evaluation.csv" download><ArrowDownToLine /> Download fixture</a></Button><Button onClick={runEvaluation} disabled={!file || running} className="bg-slate-950 text-white">{running ? <Loader2 className="animate-spin" /> : <FlaskConical />} Run evaluation</Button></div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_25px_rgb(15_23_42/4%)]">
          <div className="flex items-center justify-between"><div><h2 className="font-semibold text-slate-950">Latest result</h2><p className="mt-1 text-sm text-slate-500">Release target: at least 88% locked-test agreement</p></div>{latest ? <Badge className={latest.status === "passed" ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-50" : "bg-red-50 text-red-700 hover:bg-red-50"}>{latest.status === "passed" ? <CheckCircle2 /> : <ShieldAlert />}{latest.status}</Badge> : null}</div>
          {latest ? <><div className="mt-6 grid grid-cols-3 gap-3">{[[`${Math.round(latest.lockedAgreement * 100)}%`, "Locked agreement"], [`${Math.round(latest.macroF1 * 100)}%`, "Macro F1"], [latest.sampleCount.toLocaleString(), "Labelled records"]].map(([value, label]) => <div key={label} className="rounded-xl bg-slate-50 p-4"><p className="text-2xl font-semibold tracking-[-0.03em] tabular-nums text-slate-950">{value}</p><p className="mt-1 text-xs text-slate-500">{label}</p></div>)}</div><div className="mt-6"><div className="flex items-center justify-between text-sm"><span className="text-slate-500">Release threshold</span><span className="font-medium tabular-nums text-slate-900">{Math.round(latest.lockedAgreement * 100)} / 88</span></div><Progress value={Math.min(100, (latest.lockedAgreement / 0.88) * 100)} className="mt-2 bg-slate-200 [&_[data-slot=progress-indicator]]:bg-[var(--signal)]" /></div></> : <div className="grid min-h-52 place-items-center text-center"><div><p className="font-medium text-slate-900">No evaluation run yet</p><p className="mt-1 text-sm text-slate-500">Use the supplied 600-label fixture to establish the baseline.</p></div></div>}
        </article>
      </section>

      {result?.themeMetrics.length ? <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_25px_rgb(15_23_42/4%)]"><div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold text-slate-950">Per-theme quality</h2><p className="mt-1 text-sm text-slate-500">Precision, recall, and F1 expose failures hidden by a headline average.</p></div><Table><TableHeader><TableRow className="bg-slate-50/70 hover:bg-slate-50/70"><TableHead className="px-5">Theme</TableHead><TableHead className="text-right">Support</TableHead><TableHead className="text-right">Precision</TableHead><TableHead className="text-right">Recall</TableHead><TableHead className="px-5 text-right">F1</TableHead></TableRow></TableHeader><TableBody>{result.themeMetrics.map((metric) => <TableRow key={metric.theme}><TableCell className="px-5 font-medium text-slate-900">{metric.theme.replaceAll("_", " ")}</TableCell><TableCell className="text-right tabular-nums">{metric.support}</TableCell><TableCell className="text-right tabular-nums">{Math.round(metric.precision * 100)}%</TableCell><TableCell className="text-right tabular-nums">{Math.round(metric.recall * 100)}%</TableCell><TableCell className="px-5 text-right font-semibold tabular-nums">{Math.round(metric.f1 * 100)}%</TableCell></TableRow>)}</TableBody></Table></section> : null}

      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_25px_rgb(15_23_42/4%)]"><div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold text-slate-950">Evaluation history</h2><p className="mt-1 text-sm text-slate-500">Every result records the dataset and classifier configuration.</p></div><Table><TableHeader><TableRow className="bg-slate-50/70 hover:bg-slate-50/70"><TableHead className="px-5">Dataset</TableHead><TableHead>Configuration</TableHead><TableHead className="text-right">Samples</TableHead><TableHead className="text-right">Agreement</TableHead><TableHead className="text-right">Macro F1</TableHead><TableHead className="px-5">Status</TableHead></TableRow></TableHeader><TableBody>{data.evaluations.map((evaluation) => <TableRow key={evaluation.id}><TableCell className="px-5 font-medium text-slate-900">{evaluation.dataset_name}</TableCell><TableCell className="text-sm text-slate-500">{evaluation.configuration}</TableCell><TableCell className="text-right tabular-nums">{evaluation.sample_count}</TableCell><TableCell className="text-right tabular-nums">{Math.round(evaluation.agreement * 100)}%</TableCell><TableCell className="text-right tabular-nums">{Math.round(evaluation.macro_f1 * 100)}%</TableCell><TableCell className="px-5"><Badge variant="outline" className={evaluation.status === "passed" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}>{evaluation.status}</Badge></TableCell></TableRow>)}</TableBody></Table>{data.evaluations.length === 0 ? <div className="grid min-h-48 place-items-center text-sm text-slate-500">No saved evaluation runs.</div> : null}</section>
    </main>
  );
}
