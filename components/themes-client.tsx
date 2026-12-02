"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  FileSearch,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { EvidenceRecord, ThemeRecord } from "@/lib/types";

function statusLabel(status: ThemeRecord["status"]) {
  return status === "needs_review" ? "Needs review" : status[0].toUpperCase() + status.slice(1).replace("_", " ");
}

export function ThemesClient() {
  const router = useRouter();
  const { data, error, loading, refresh } = useDashboardData();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<EvidenceRecord[]>([]);
  const [loadingEvidence, setLoadingEvidence] = useState(false);
  const [action, setAction] = useState<string | null>(null);

  const themes = useMemo(
    () => (data?.themes ?? []).filter((theme) => `${theme.name} ${theme.summary}`.toLowerCase().includes(query.toLowerCase())),
    [data?.themes, query],
  );
  const selected = data?.themes.find((theme) => theme.id === selectedId) ?? themes[0] ?? null;

  useEffect(() => {
    if (!selected?.id) return;
    const controller = new AbortController();
    Promise.resolve().then(() => setLoadingEvidence(true));
    fetch(`/api/themes/${selected.id}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json()) as { evidence?: EvidenceRecord[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? "Evidence could not be loaded.");
        setEvidence(body.evidence ?? []);
      })
      .catch((loadError) => {
        if ((loadError as Error).name !== "AbortError") toast.error(loadError instanceof Error ? loadError.message : "Evidence could not be loaded.");
      })
      .finally(() => setLoadingEvidence(false));
    return () => controller.abort();
  }, [selected?.id]);

  async function updateTheme(theme: ThemeRecord, nextAction: "mark_reviewed" | "reopen") {
    setAction(nextAction);
    try {
      const response = await fetch(`/api/themes/${theme.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: nextAction }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Theme could not be updated.");
      toast.success(nextAction === "mark_reviewed" ? "Theme marked reviewed." : "Theme returned to review.");
      await refresh();
    } catch (updateError) {
      toast.error(updateError instanceof Error ? updateError.message : "Theme could not be updated.");
    } finally {
      setAction(null);
    }
  }

  async function generatePrd(theme: ThemeRecord) {
    setAction("generate");
    try {
      const response = await fetch("/api/prds/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ themeId: theme.id }),
      });
      const body = (await response.json()) as { prdId?: string; error?: string };
      if (!response.ok || !body.prdId) throw new Error(body.error ?? "PRD generation failed.");
      toast.success("Source-linked PRD draft created.");
      router.push(`/prds/${body.prdId}`);
    } catch (generationError) {
      toast.error(generationError instanceof Error ? generationError.message : "PRD generation failed.");
    } finally {
      setAction(null);
    }
  }

  if (loading) return <main className="mx-auto w-full max-w-[1540px] p-4 sm:p-6 lg:p-8"><Skeleton className="h-[720px] bg-slate-200" /></main>;
  if (error || !data) return <main className="p-8 text-sm text-red-600">{error ?? "Workspace unavailable."}</main>;

  return (
    <main className="mx-auto w-full max-w-[1540px] p-4 sm:p-6 lg:p-8">
      <section className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge className="border-0 bg-cyan-50 text-[var(--signal-dark)] hover:bg-cyan-50"><FileSearch /> Human review required</Badge>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-slate-950">Validate themes before they shape a product decision</h1>
          <p className="mt-2 text-sm text-slate-600">Every model suggestion remains editable, attributable, and reversible.</p>
        </div>
        <Button variant="outline" onClick={() => refresh()} className="bg-white"><RefreshCw /> Refresh</Button>
      </section>

      <section className="grid min-h-[680px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_35px_rgb(15_23_42/5%)] xl:grid-cols-[minmax(0,1fr)_410px]">
        <div className="min-w-0 border-b border-slate-200 xl:border-b-0 xl:border-r">
          <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="text-lg font-semibold tracking-tight text-slate-950">Theme queue</h2><p className="mt-1 text-sm text-slate-500">{themes.length} visible themes</p></div>
            <div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search themes" placeholder="Search themes" className="bg-slate-50 pl-9" /></div>
          </div>

          <Table>
            <TableHeader><TableRow className="bg-slate-50/70 hover:bg-slate-50/70"><TableHead className="w-full px-5 text-xs text-slate-500">Theme</TableHead><TableHead className="px-3 text-right text-xs text-slate-500">Signals</TableHead><TableHead className="px-3 text-right text-xs text-slate-500">Confidence</TableHead><TableHead className="px-5 text-xs text-slate-500">Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {themes.map((theme) => (
                <TableRow key={theme.id} data-state={selected?.id === theme.id ? "selected" : undefined} className="align-top data-[state=selected]:bg-cyan-50/55">
                  <TableCell className="whitespace-normal px-5 py-4">
                    <button onClick={() => setSelectedId(theme.id)} className="flex w-full gap-3 text-left">
                      <div className={`mt-1.5 size-2 shrink-0 rounded-full ${theme.status === "reviewed" ? "bg-emerald-500" : theme.status === "needs_review" ? "bg-amber-400" : "bg-slate-300"}`} />
                      <div><p className="font-medium text-slate-950">{theme.name}</p><p className="mt-1 max-w-xl text-sm leading-5 text-slate-500">{theme.summary}</p><p className="mt-2 text-xs text-slate-400">Across {theme.source_count} sources · version {theme.version}</p></div>
                    </button>
                  </TableCell>
                  <TableCell className="px-3 py-4 text-right font-medium tabular-nums text-slate-700">{theme.signal_count.toLocaleString()}</TableCell>
                  <TableCell className="px-3 py-4 text-right font-medium tabular-nums text-slate-700">{Math.round(theme.confidence * 100)}%</TableCell>
                  <TableCell className="px-5 py-4"><Badge variant="outline" className={theme.status === "reviewed" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}>{statusLabel(theme.status)}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {themes.length === 0 ? <div className="grid min-h-72 place-items-center p-8 text-center"><div><p className="font-medium text-slate-900">No themes match this search</p><p className="mt-1 text-sm text-slate-500">Clear the search or import evidence first.</p></div></div> : null}
        </div>

        <aside className="bg-slate-50/70 p-5 sm:p-6">
          {selected ? (
            <>
              <div className="mb-5 flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--signal-dark)]">Selected theme</p><h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950">{selected.name}</h3></div><Button variant="ghost" size="icon" aria-label="Open selected theme"><ArrowUpRight /></Button></div>
              <div className="grid grid-cols-3 gap-2">
                {[[selected.signal_count.toLocaleString(), "Signals"], [String(selected.source_count), "Sources"], [`${Math.round(selected.confidence * 100)}%`, "Confidence"]].map(([value, label]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-lg font-semibold tabular-nums text-slate-950">{value}</p><p className="mt-1 text-xs text-slate-500">{label}</p></div>)}
              </div>

              <div className="mt-6"><div className="mb-3 flex items-center justify-between"><h4 className="text-sm font-semibold text-slate-900">Representative evidence</h4><span className="text-xs text-slate-500">Ranked by relevance</span></div>
                {loadingEvidence ? <div className="space-y-3"><Skeleton className="h-28 bg-slate-200" /><Skeleton className="h-28 bg-slate-200" /></div> : null}
                {!loadingEvidence && evidence.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center"><p className="text-sm font-medium text-slate-800">No evidence yet</p><p className="mt-1 text-xs text-slate-500">Import the synthetic 10,000-record fixture to populate this theme.</p></div> : null}
                <div className="space-y-3">
                  {evidence.slice(0, 4).map((item) => <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="mb-2 flex items-center gap-2 text-xs text-slate-500"><MessageSquareText className="size-3.5" /><span>{item.source_category.replaceAll("_", " ")}</span><span>·</span><span>{item.external_id}</span></div><p className="line-clamp-4 text-sm leading-5 text-slate-700">“{item.body}”</p></article>)}
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2">
                {selected.status === "reviewed" ? <Button variant="outline" className="bg-white" onClick={() => updateTheme(selected, "reopen")} disabled={Boolean(action)}>{action === "reopen" ? <Loader2 className="animate-spin" /> : <RefreshCw />} Reopen</Button> : <Button variant="outline" className="bg-white" onClick={() => updateTheme(selected, "mark_reviewed")} disabled={Boolean(action) || selected.signal_count === 0}>{action === "mark_reviewed" ? <Loader2 className="animate-spin" /> : <Check />} Mark reviewed</Button>}
                <Button className="bg-slate-950 text-white hover:bg-slate-800" onClick={() => generatePrd(selected)} disabled={Boolean(action) || selected.status !== "reviewed" || selected.signal_count === 0}>{action === "generate" ? <Loader2 className="animate-spin" /> : <Sparkles />} Generate PRD</Button>
              </div>
            </>
          ) : <div className="grid min-h-96 place-items-center text-center"><p className="text-sm text-slate-500">Select a theme to inspect evidence.</p></div>}
        </aside>
      </section>
    </main>
  );
}
