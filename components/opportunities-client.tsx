"use client";

import { useState } from "react";
import { Calculator, ChartNoAxesCombined, FilePenLine, Loader2, RefreshCw } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useDashboardData } from "@/components/use-dashboard";
import type { OpportunityRecord } from "@/lib/types";

export function OpportunitiesClient() {
  const { data, error, loading, refresh } = useDashboardData();
  const [selected, setSelected] = useState<OpportunityRecord | null>(null);
  const [saving, setSaving] = useState(false);

  if (loading) return <main className="mx-auto w-full max-w-[1450px] p-8"><Skeleton className="h-[520px] bg-slate-200" /></main>;
  if (error || !data) return <main className="p-8 text-sm text-red-600">{error ?? "Workspace unavailable."}</main>;

  async function saveRice(formData: FormData) {
    if (!selected) return;
    setSaving(true);
    try {
      const response = await fetch("/api/rice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          opportunityId: selected.id,
          reach: Number(formData.get("reach")),
          impact: Number(formData.get("impact")),
          confidence: Number(formData.get("confidence")) / 100,
          effort: Number(formData.get("effort")),
          rationale: String(formData.get("rationale") ?? ""),
        }),
      });
      const body = (await response.json()) as { score?: number; error?: string };
      if (!response.ok) throw new Error(body.error ?? "RICE update failed.");
      toast.success(`RICE score updated to ${body.score?.toLocaleString()}.`);
      setSelected(null);
      await refresh();
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "RICE update failed.");
    } finally {
      setSaving(false);
    }
  }

  const scores = data.opportunities.map((item) => Number(item.score ?? 0));
  const averageScore = scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0;

  return (
    <main className="mx-auto w-full max-w-[1450px] p-4 sm:p-6 lg:p-8">
      <section className="mb-5 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Prioritized opportunities", value: data.opportunities.length, detail: "Generated from reviewed themes", icon: ChartNoAxesCombined },
          { label: "Average RICE", value: averageScore.toFixed(1), detail: "Quarterly reach · person-weeks", icon: Calculator },
          { label: "Needs confirmation", value: data.opportunities.filter((item) => !item.rice_version || item.rice_version === 1).length, detail: "Initial model suggestions", icon: FilePenLine },
        ].map((metric) => <article key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_25px_rgb(15_23_42/4%)]"><div className="flex items-start justify-between"><div><p className="text-sm text-slate-500">{metric.label}</p><p className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-slate-950">{metric.value}</p></div><div className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-600"><metric.icon className="size-5" /></div></div><p className="mt-3 text-sm text-slate-500">{metric.detail}</p></article>)}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_25px_rgb(15_23_42/4%)]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h1 className="font-semibold text-slate-950">Opportunity ranking</h1><p className="mt-1 text-sm text-slate-500">AI suggestions are drafts until a human confirms the units and rationale.</p></div><Button variant="outline" className="bg-white" onClick={() => refresh()}><RefreshCw /> Refresh</Button></div>
        <Table>
          <TableHeader><TableRow className="bg-slate-50/70 hover:bg-slate-50/70"><TableHead className="px-5">Opportunity</TableHead><TableHead className="text-right">Reach</TableHead><TableHead className="text-right">Impact</TableHead><TableHead className="text-right">Confidence</TableHead><TableHead className="text-right">Effort</TableHead><TableHead className="text-right">RICE score</TableHead><TableHead className="px-5 text-right">Action</TableHead></TableRow></TableHeader>
          <TableBody>
            {data.opportunities.map((opportunity) => <TableRow key={opportunity.id}><TableCell className="px-5 py-4"><p className="font-medium text-slate-900">{opportunity.title}</p><div className="mt-1 flex items-center gap-2"><Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-600">v{opportunity.rice_version ?? 0}</Badge><span className="text-xs text-slate-500">{opportunity.status}</span></div></TableCell><TableCell className="text-right tabular-nums">{Number(opportunity.reach ?? 0).toLocaleString()}</TableCell><TableCell className="text-right tabular-nums">{opportunity.impact ?? "—"}</TableCell><TableCell className="text-right tabular-nums">{opportunity.rice_confidence == null ? "—" : `${Math.round(opportunity.rice_confidence * 100)}%`}</TableCell><TableCell className="text-right tabular-nums">{opportunity.effort ?? "—"}</TableCell><TableCell className="text-right text-base font-semibold tabular-nums text-slate-950">{Number(opportunity.score ?? 0).toFixed(1)}</TableCell><TableCell className="px-5 text-right"><Button variant="outline" size="sm" className="bg-white" onClick={() => setSelected(opportunity)}><Calculator /> Re-score</Button></TableCell></TableRow>)}
          </TableBody>
        </Table>
        {data.opportunities.length === 0 ? <div className="grid min-h-72 place-items-center p-8 text-center"><div><p className="font-medium text-slate-900">No opportunities yet</p><p className="mt-1 text-sm text-slate-500">Review a theme and generate its first PRD to create an opportunity.</p><Button asChild className="mt-4 bg-slate-950 text-white"><a href="/themes">Review themes</a></Button></div></div> : null}
      </section>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader><DialogTitle>Confirm RICE inputs</DialogTitle><DialogDescription>Quarterly reach and person-weeks are fixed for this version. Every confirmation creates history.</DialogDescription></DialogHeader>
          {selected ? <form action={saveRice} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div><Label htmlFor="reach">Reach · unique users/accounts</Label><Input id="reach" name="reach" type="number" min="0" defaultValue={selected.reach ?? 0} className="mt-2" required /></div>
              <div><Label htmlFor="impact">Impact</Label><NativeSelect id="impact" name="impact" defaultValue={String(selected.impact ?? 1)} className="mt-2 w-full"><NativeSelectOption value="0.25">0.25 · Minimal</NativeSelectOption><NativeSelectOption value="0.5">0.5 · Low</NativeSelectOption><NativeSelectOption value="1">1 · Medium</NativeSelectOption><NativeSelectOption value="2">2 · High</NativeSelectOption><NativeSelectOption value="3">3 · Massive</NativeSelectOption></NativeSelect></div>
              <div><Label htmlFor="confidence">Confidence · percent</Label><Input id="confidence" name="confidence" type="number" min="0" max="100" defaultValue={Math.round(Number(selected.rice_confidence ?? 0) * 100)} className="mt-2" required /></div>
              <div><Label htmlFor="effort">Effort · person-weeks</Label><Input id="effort" name="effort" type="number" min="0.25" step="0.25" defaultValue={selected.effort ?? 1} className="mt-2" required /></div>
            </div>
            <div><Label htmlFor="rationale">Rationale</Label><Textarea id="rationale" name="rationale" className="mt-2 min-h-24" placeholder="Why are these inputs appropriate for the next quarter?" /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setSelected(null)} disabled={saving}>Cancel</Button><Button type="submit" className="bg-slate-950 text-white" disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Calculator />} Confirm new version</Button></DialogFooter>
          </form> : null}
        </DialogContent>
      </Dialog>
    </main>
  );
}
