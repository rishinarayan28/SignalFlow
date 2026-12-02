"use client";

import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  FileCheck2,
  Layers3,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardData } from "@/components/use-dashboard";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US", { notation: value > 9999 ? "compact" : "standard" }).format(value);
}

export function DashboardClient() {
  const { data, error, loading } = useDashboardData();

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <Skeleton className="h-40 w-full bg-slate-200" />
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Skeleton className="h-64 bg-slate-200 lg:col-span-2" />
          <Skeleton className="h-64 bg-slate-200" />
        </div>
      </main>
    );
  }

  if (!data || error) {
    return (
      <main className="grid min-h-[70vh] place-items-center p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-950">Workspace unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error ?? "No workspace data was returned."}</p>
          <p className="mt-4 text-xs text-slate-500">If this is the first run, apply the local database migration and refresh.</p>
        </div>
      </main>
    );
  }

  const total = Number(data.totals.total ?? 0);
  const accepted = Number(data.totals.accepted ?? 0);
  const reviewedThemes = data.themes.filter((theme) => theme.status === "reviewed").length;
  const latestRun = data.runs[0];
  const latestEvaluation = data.evaluations[0];
  const coverage = total > 0 ? Math.round(((accepted + Number(data.totals.duplicates ?? 0)) / total) * 100) : 0;

  return (
    <main className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-[linear-gradient(125deg,#ffffff_0%,#ffffff_62%,#e9f8f5_100%)] shadow-[0_10px_35px_rgb(15_23_42/5%)]">
        <div className="grid gap-8 p-6 lg:grid-cols-[1fr_auto] lg:items-center lg:p-8">
          <div>
            <Badge className="border-0 bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
              <ShieldCheck /> Internal workspace
            </Badge>
            <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-4xl">
              Evidence is only useful when the decision stays traceable.
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
              Import product signals, validate themes, score opportunities, and move source-linked PRDs through human approval.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:flex-col">
            <Button asChild className="bg-slate-950 text-white hover:bg-slate-800">
              <Link href="/sources">Import signals <ArrowRight /></Link>
            </Button>
            <Button asChild variant="outline" className="bg-white">
              <Link href="/themes">Review themes</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Signals", value: formatNumber(total), detail: `${formatNumber(Number(data.totals.duplicates ?? 0))} grouped duplicates`, icon: Database },
          { label: "Themes", value: String(data.themes.length), detail: `${reviewedThemes} human-reviewed`, icon: Layers3 },
          { label: "PRDs", value: String(data.prds.length), detail: `${data.prds.filter((prd) => prd.status === "approved").length} approved`, icon: FileCheck2 },
          { label: "Latest agreement", value: latestEvaluation ? `${Math.round(latestEvaluation.agreement * 100)}%` : "Pending", detail: latestEvaluation ? `${latestEvaluation.sample_count} labelled records` : "Run the 600-label evaluation", icon: CheckCircle2 },
        ].map((metric) => (
          <article key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_25px_rgb(15_23_42/4%)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-500">{metric.label}</p>
                <p className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-slate-950">{metric.value}</p>
              </div>
              <div className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-600"><metric.icon className="size-5" /></div>
            </div>
            <p className="mt-3 text-sm text-slate-500">{metric.detail}</p>
          </article>
        ))}
      </section>

      <section className="mt-5 grid min-w-0 gap-5 xl:grid-cols-[1.4fr_1fr]">
        <article className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_25px_rgb(15_23_42/4%)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="min-w-0">
              <h2 className="font-semibold text-slate-950">Review queue</h2>
              <p className="mt-1 text-sm text-slate-500">Highest-volume themes awaiting a decision.</p>
            </div>
            <Button asChild variant="ghost" size="sm"><Link href="/themes">View all <ArrowRight /></Link></Button>
          </div>
          <div className="divide-y divide-slate-100">
            {data.themes.slice(0, 5).map((theme) => (
              <Link key={theme.id} href={`/themes#${theme.id}`} className="flex min-w-0 items-center gap-4 px-5 py-4 transition-colors hover:bg-slate-50">
                <div className={`size-2 shrink-0 rounded-full ${theme.status === "reviewed" ? "bg-emerald-500" : "bg-amber-400"}`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{theme.name}</p>
                  <p className="mt-1 truncate text-sm text-slate-500">{theme.summary}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums text-slate-900">{formatNumber(theme.signal_count)}</p>
                  <p className="text-xs text-slate-500">signals</p>
                </div>
              </Link>
            ))}
          </div>
        </article>

        <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_25px_rgb(15_23_42/4%)]">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-cyan-50 text-[var(--signal-dark)]"><Activity className="size-5" /></div>
            <div>
              <h2 className="font-semibold text-slate-950">Latest processing run</h2>
              <p className="text-sm text-slate-500">{latestRun?.file_name ?? "No dataset imported"}</p>
            </div>
          </div>
          <div className="mt-6 flex items-center justify-between text-sm">
            <span className="text-slate-500">Pipeline coverage</span>
            <span className="font-semibold tabular-nums text-slate-950">{coverage}%</span>
          </div>
          <Progress value={coverage} className="mt-2 bg-slate-200 [&_[data-slot=progress-indicator]]:bg-[var(--signal)]" />
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-lg font-semibold tabular-nums text-slate-950">{formatNumber(latestRun?.accepted_count ?? 0)}</p>
              <p className="text-xs text-slate-500">Accepted</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-lg font-semibold tabular-nums text-slate-950">{formatNumber(latestRun?.duplicate_count ?? 0)}</p>
              <p className="text-xs text-slate-500">Duplicates</p>
            </div>
          </div>
          <Button asChild variant="outline" className="mt-5 w-full bg-white"><Link href="/runs">Open run history</Link></Button>
        </article>
      </section>
    </main>
  );
}
