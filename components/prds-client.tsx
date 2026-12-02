"use client";

import { ArrowRight, CheckCircle2, Clock3, FilePenLine, Files } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  draft: "border-slate-200 bg-slate-50 text-slate-700",
  in_review: "border-blue-200 bg-blue-50 text-blue-700",
  changes_requested: "border-amber-200 bg-amber-50 text-amber-700",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  archived: "border-slate-200 bg-slate-100 text-slate-500",
};

export function PrdsClient() {
  const { data, error, loading } = useDashboardData();
  if (loading) return <main className="mx-auto w-full max-w-[1450px] p-8"><Skeleton className="h-[520px] bg-slate-200" /></main>;
  if (error || !data) return <main className="p-8 text-sm text-red-600">{error ?? "Workspace unavailable."}</main>;

  return (
    <main className="mx-auto w-full max-w-[1450px] p-4 sm:p-6 lg:p-8">
      <section className="mb-5 grid gap-4 sm:grid-cols-3">
        {[
          { label: "All PRDs", value: data.prds.length, detail: "Versioned decision records", icon: Files },
          { label: "In review", value: data.prds.filter((prd) => prd.status === "in_review").length, detail: "Awaiting reviewer action", icon: Clock3 },
          { label: "Approved", value: data.prds.filter((prd) => prd.status === "approved").length, detail: "Immutable snapshots", icon: CheckCircle2 },
        ].map((metric) => <article key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_25px_rgb(15_23_42/4%)]"><div className="flex items-start justify-between"><div><p className="text-sm text-slate-500">{metric.label}</p><p className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-slate-950">{metric.value}</p></div><div className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-600"><metric.icon className="size-5" /></div></div><p className="mt-3 text-sm text-slate-500">{metric.detail}</p></article>)}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_25px_rgb(15_23_42/4%)]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h1 className="font-semibold text-slate-950">Product requirements</h1><p className="mt-1 text-sm text-slate-500">Drafts remain editable; approved versions remain immutable.</p></div><Button asChild variant="outline" className="bg-white"><a href="/themes"><FilePenLine /> Create from theme</a></Button></div>
        <Table>
          <TableHeader><TableRow className="bg-slate-50/70 hover:bg-slate-50/70"><TableHead className="px-5">Document</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Version</TableHead><TableHead>Updated</TableHead><TableHead className="px-5 text-right">Open</TableHead></TableRow></TableHeader>
          <TableBody>
            {data.prds.map((prd) => <TableRow key={prd.id}><TableCell className="px-5 py-4"><p className="font-medium text-slate-900">{prd.title}</p><p className="mt-1 text-xs text-slate-500">Decision record {prd.id.slice(0, 8)}</p></TableCell><TableCell><Badge variant="outline" className={statusStyle[prd.status] ?? statusStyle.draft}>{prd.status.replaceAll("_", " ")}</Badge></TableCell><TableCell className="text-right font-medium tabular-nums">v{prd.current_version}</TableCell><TableCell className="text-sm text-slate-500">{new Date(prd.updated_at).toLocaleString()}</TableCell><TableCell className="px-5 text-right"><Button asChild variant="ghost" size="sm"><a href={`/prds/${prd.id}`}>Open <ArrowRight /></a></Button></TableCell></TableRow>)}
          </TableBody>
        </Table>
        {data.prds.length === 0 ? <div className="grid min-h-72 place-items-center p-8 text-center"><div><p className="font-medium text-slate-900">No PRDs yet</p><p className="mt-1 text-sm text-slate-500">Import evidence, review a theme, and create its first source-linked draft.</p><Button asChild className="mt-4 bg-slate-950 text-white"><a href="/themes">Go to theme review</a></Button></div></div> : null}
      </section>
    </main>
  );
}
