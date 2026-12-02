"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Download, FileDiff, Loader2, Pencil, Send, Undo2 } from "lucide-react";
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
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type Requirement = { priority: string; text: string; citations?: string[] };
type PrdContent = {
  summary: string;
  problem: string;
  users: string[];
  goals: string[];
  nonGoals: string[];
  requirements: Requirement[];
  successMetrics: string[];
  risks: string[];
  openQuestions: string[];
};
type Citation = { id: string; signalId: string; externalId: string; sourceCategory: string; excerpt: string; occurredAt: string | null };
type Version = { id: string; version: number; content_json: string; citations_json: string; change_summary: string | null; created_at: string; approved_at: string | null };
type Detail = { prd: Record<string, unknown>; versions: Version[] };

function parseContent(version: Version | undefined): PrdContent | null {
  if (!version) return null;
  return JSON.parse(version.content_json) as PrdContent;
}

function parseCitations(version: Version | undefined): Citation[] {
  if (!version) return [];
  return JSON.parse(version.citations_json) as Citation[];
}

export function PrdDetailClient({ id }: { id: string }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const fetchDetail = useCallback(async () => {
    const response = await fetch(`/api/prds/${id}`, { cache: "no-store" });
    const body = (await response.json()) as Detail & { error?: string };
    if (!response.ok) throw new Error(body.error ?? "PRD could not be loaded.");
    return body;
  }, [id]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const body = await fetchDetail();
      setDetail(body);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "PRD could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [fetchDetail]);

  useEffect(() => {
    let active = true;
    fetchDetail()
      .then((body) => {
        if (!active) return;
        setDetail(body);
        setError(null);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "PRD could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [fetchDetail]);

  const currentVersion = detail?.versions[0];
  const previousVersion = detail?.versions[1];
  const content = useMemo(() => parseContent(currentVersion), [currentVersion]);
  const previousContent = useMemo(() => parseContent(previousVersion), [previousVersion]);
  const citations = useMemo(() => parseCitations(currentVersion), [currentVersion]);
  const changedSections = content && previousContent ? Object.keys(content).filter((key) => JSON.stringify(content[key as keyof PrdContent]) !== JSON.stringify(previousContent[key as keyof PrdContent])) : [];

  async function transition(action: "submit" | "request_changes" | "approve") {
    setWorking(action);
    try {
      const response = await fetch(`/api/prds/${id}/transition`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
      const body = (await response.json()) as { error?: string; status?: string };
      if (!response.ok) throw new Error(body.error ?? "Transition failed.");
      toast.success(`PRD moved to ${body.status?.replaceAll("_", " ")}.`);
      await load();
    } catch (transitionError) {
      toast.error(transitionError instanceof Error ? transitionError.message : "Transition failed.");
    } finally {
      setWorking(null);
    }
  }

  async function saveRevision(formData: FormData) {
    if (!content) return;
    setWorking("save");
    try {
      const nextContent: PrdContent = {
        ...content,
        summary: String(formData.get("summary") ?? "").trim(),
        problem: String(formData.get("problem") ?? "").trim(),
      };
      const response = await fetch(`/api/prds/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: nextContent, changeSummary: String(formData.get("changeSummary") ?? "") }) });
      const body = (await response.json()) as { error?: string; version?: number };
      if (!response.ok) throw new Error(body.error ?? "Revision could not be saved.");
      toast.success(`Version ${body.version} created.`);
      setEditing(false);
      await load();
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "Revision could not be saved.");
    } finally {
      setWorking(null);
    }
  }

  function exportMarkdown() {
    if (!content || !detail) return;
    const title = String(detail.prd.title);
    const lines = [
      `# ${title}`,
      "",
      `Status: ${String(detail.prd.status).replaceAll("_", " ")} · Version ${String(detail.prd.current_version)}`,
      "",
      "## Summary", "", content.summary,
      "", "## Problem", "", content.problem,
      "", "## Users", "", ...content.users.map((item) => `- ${item}`),
      "", "## Goals", "", ...content.goals.map((item) => `- ${item}`),
      "", "## Non-goals", "", ...content.nonGoals.map((item) => `- ${item}`),
      "", "## Requirements", "", ...content.requirements.map((item) => `- **${item.priority}:** ${item.text} ${(item.citations ?? []).map((citation) => `[${citation}]`).join(" ")}`),
      "", "## Success metrics", "", ...content.successMetrics.map((item) => `- ${item}`),
      "", "## Risks", "", ...content.risks.map((item) => `- ${item}`),
      "", "## Open questions", "", ...content.openQuestions.map((item) => `- ${item}`),
      "", "## Sources", "", ...citations.map((citation) => `- [${citation.id}] ${citation.externalId} · ${citation.sourceCategory}: ${citation.excerpt}`),
    ];
    const url = URL.createObjectURL(new Blob([`${lines.join("\n")}\n`], { type: "text/markdown" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Markdown export created.");
  }

  if (loading) return <main className="mx-auto w-full max-w-[1200px] p-8"><Skeleton className="h-[700px] bg-slate-200" /></main>;
  if (error || !detail || !content) return <main className="p-8 text-sm text-red-600">{error ?? "PRD unavailable."}</main>;

  const status = String(detail.prd.status);

  return (
    <main className="mx-auto w-full max-w-[1280px] p-4 sm:p-6 lg:p-8">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><Button asChild variant="ghost" size="sm" className="-ml-3"><Link href="/prds"><ArrowLeft /> All PRDs</Link></Button><div className="mt-2 flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold tracking-[-0.03em] text-slate-950">{String(detail.prd.title)}</h1><Badge variant="outline" className="bg-white">{status.replaceAll("_", " ")}</Badge><Badge variant="outline" className="bg-white">v{String(detail.prd.current_version)}</Badge></div></div>
        <div className="flex flex-wrap gap-2"><Button variant="outline" className="bg-white" onClick={exportMarkdown}><Download /> Export</Button><Button variant="outline" className="bg-white" onClick={() => setEditing(true)}><Pencil /> New revision</Button>{status === "draft" || status === "changes_requested" ? <Button onClick={() => transition("submit")} disabled={Boolean(working)} className="bg-slate-950 text-white"><Send /> Submit review</Button> : null}{status === "in_review" ? <><Button variant="outline" onClick={() => transition("request_changes")} disabled={Boolean(working)}><Undo2 /> Request changes</Button><Button onClick={() => transition("approve")} disabled={Boolean(working)} className="bg-[var(--signal-dark)] text-white hover:bg-[var(--signal)]"><Check /> Approve</Button></> : null}</div>
      </div>

      <Tabs defaultValue="document" className="gap-5">
        <TabsList variant="line"><TabsTrigger value="document">Document</TabsTrigger><TabsTrigger value="evidence">Evidence · {citations.length}</TabsTrigger><TabsTrigger value="versions">Versions · {detail.versions.length}</TabsTrigger><TabsTrigger value="rice">RICE</TabsTrigger></TabsList>
        <TabsContent value="document"><article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_25px_rgb(15_23_42/4%)] sm:p-9"><section><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--signal-dark)]">Summary</p><p className="mt-3 text-base leading-7 text-slate-700">{content.summary}</p></section><section className="mt-8"><h2 className="text-xl font-semibold text-slate-950">Problem</h2><p className="mt-3 leading-7 text-slate-700">{content.problem}</p></section><div className="mt-8 grid gap-8 md:grid-cols-2"><ListSection title="Users" items={content.users} /><ListSection title="Goals" items={content.goals} /><ListSection title="Non-goals" items={content.nonGoals} /><ListSection title="Success metrics" items={content.successMetrics} /></div><section className="mt-8"><h2 className="text-xl font-semibold text-slate-950">Requirements</h2><div className="mt-4 space-y-3">{content.requirements.map((item, index) => <div key={`${item.priority}-${index}`} className="rounded-xl border border-slate-200 p-4"><div className="flex items-start gap-3"><Badge className="mt-0.5 bg-slate-950 text-white">{item.priority}</Badge><div><p className="leading-6 text-slate-800">{item.text}</p><p className="mt-2 text-xs font-medium text-[var(--signal-dark)]">{(item.citations ?? []).join(" · ")}</p></div></div></div>)}</div></section><div className="mt-8 grid gap-8 md:grid-cols-2"><ListSection title="Risks" items={content.risks} /><ListSection title="Open questions" items={content.openQuestions} /></div></article></TabsContent>
        <TabsContent value="evidence"><div className="grid gap-4 md:grid-cols-2">{citations.map((citation) => <article key={citation.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_25px_rgb(15_23_42/4%)]"><div className="flex items-center justify-between"><Badge className="bg-cyan-50 text-[var(--signal-dark)] hover:bg-cyan-50">{citation.id}</Badge><span className="text-xs text-slate-500">{citation.externalId}</span></div><p className="mt-4 text-sm leading-6 text-slate-700">“{citation.excerpt}”</p><p className="mt-3 text-xs text-slate-500">{citation.sourceCategory.replaceAll("_", " ")}</p></article>)}</div></TabsContent>
        <TabsContent value="versions"><div className="grid gap-5 lg:grid-cols-[320px_1fr]"><div className="space-y-3">{detail.versions.map((version) => <article key={version.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between"><p className="font-semibold text-slate-900">Version {version.version}</p>{version.approved_at ? <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">Approved</Badge> : null}</div><p className="mt-2 text-sm text-slate-600">{version.change_summary ?? "Saved revision"}</p><p className="mt-2 text-xs text-slate-500">{new Date(version.created_at).toLocaleString()}</p></article>)}</div><article className="rounded-2xl border border-slate-200 bg-white p-6"><div className="flex items-center gap-2"><FileDiff className="size-5 text-[var(--signal-dark)]" /><h2 className="font-semibold text-slate-950">Latest version diff</h2></div>{previousContent ? <><p className="mt-3 text-sm text-slate-500">Changed sections: {changedSections.length ? changedSections.join(", ") : "No content changes detected"}</p><div className="mt-5 grid gap-4 md:grid-cols-2"><div className="rounded-xl bg-red-50/70 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-red-700">Previous summary</p><p className="mt-2 text-sm leading-6 text-slate-700">{previousContent.summary}</p></div><div className="rounded-xl bg-emerald-50/70 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Current summary</p><p className="mt-2 text-sm leading-6 text-slate-700">{content.summary}</p></div></div></> : <p className="mt-4 text-sm text-slate-500">Create a revision to see a section-level comparison.</p>}</article></div></TabsContent>
        <TabsContent value="rice"><article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_25px_rgb(15_23_42/4%)]"><h2 className="font-semibold text-slate-950">Prioritization snapshot</h2><p className="mt-1 text-sm text-slate-500">Pinned to this opportunity; new confirmations create history.</p><div className="mt-6 grid gap-4 sm:grid-cols-5">{[["Reach", Number(detail.prd.reach ?? 0).toLocaleString()], ["Impact", String(detail.prd.impact ?? "—")], ["Confidence", `${Math.round(Number(detail.prd.rice_confidence ?? 0) * 100)}%`], ["Effort", `${String(detail.prd.effort ?? "—")} weeks`], ["RICE", Number(detail.prd.score ?? 0).toFixed(1)]].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-xl font-semibold tabular-nums text-slate-950">{value}</p></div>)}</div></article></TabsContent>
      </Tabs>

      <Dialog open={editing} onOpenChange={setEditing}><DialogContent className="sm:max-w-2xl"><DialogHeader><DialogTitle>Create a new immutable version</DialogTitle><DialogDescription>The current version remains unchanged. Saving creates a new Draft version and invalidates any prior approval for the new head only.</DialogDescription></DialogHeader><form action={saveRevision} className="space-y-4"><div><Label htmlFor="summary">Summary</Label><Textarea id="summary" name="summary" defaultValue={content.summary} className="mt-2 min-h-28" required /></div><div><Label htmlFor="problem">Problem</Label><Textarea id="problem" name="problem" defaultValue={content.problem} className="mt-2 min-h-32" required /></div><div><Label htmlFor="changeSummary">Change summary</Label><Textarea id="changeSummary" name="changeSummary" placeholder="What changed and why?" className="mt-2 min-h-20" required /></div><DialogFooter><Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={Boolean(working)}>Cancel</Button><Button type="submit" className="bg-slate-950 text-white" disabled={Boolean(working)}>{working === "save" ? <Loader2 className="animate-spin" /> : <Pencil />} Save version {Number(detail.prd.current_version) + 1}</Button></DialogFooter></form></DialogContent></Dialog>
    </main>
  );
}

function ListSection({ title, items }: { title: string; items: string[] }) {
  return <section><h2 className="text-lg font-semibold text-slate-950">{title}</h2><ul className="mt-3 space-y-2">{items.map((item) => <li key={item} className="flex gap-3 text-sm leading-6 text-slate-700"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--signal)]" />{item}</li>)}</ul></section>;
}
