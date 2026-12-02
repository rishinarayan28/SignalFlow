import { getChatGPTUser } from "@/app/chatgpt-auth";
import { audit, database, requireRole } from "@/lib/persistence";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });
  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor", "contributor"]);
    const { runId } = (await request.json()) as { runId?: string };
    if (!runId) throw new Error("Run ID is required.");
    const db = database();
    const run = await db.prepare("SELECT * FROM ingestion_runs WHERE id = ? AND workspace_id = ?").bind(runId, workspaceId).first<Record<string, unknown>>();
    if (!run) return Response.json({ error: "Ingestion run not found." }, { status: 404 });
    const received = Number(run.received_count ?? 0);
    const accepted = Number(run.accepted_count ?? 0);
    const duplicates = Number(run.duplicate_count ?? 0);
    const quarantined = Number(run.quarantined_count ?? 0);
    if (accepted + duplicates + quarantined !== received) {
      return Response.json({ error: `Run is incomplete: ${accepted + duplicates + quarantined} of ${received} records are accounted for.` }, { status: 409 });
    }

    const [sourceCounts, themeCounts] = await Promise.all([
      db.prepare("SELECT source_id, COUNT(*) AS count FROM signals WHERE workspace_id = ? GROUP BY source_id").bind(workspaceId).all<{ source_id: string; count: number }>(),
      db.prepare(
        `SELECT theme_id, COUNT(*) AS signal_count, COUNT(DISTINCT source_category) AS source_count,
                AVG(theme_confidence) AS confidence
         FROM signals WHERE workspace_id = ? AND status = 'accepted' AND theme_id IS NOT NULL GROUP BY theme_id`,
      ).bind(workspaceId).all<{ theme_id: string; signal_count: number; source_count: number; confidence: number }>(),
    ]);
    const now = new Date().toISOString();
    await db.batch([
      ...sourceCounts.results.map((item) => db.prepare("UPDATE sources SET record_count = ?, last_synced_at = ?, status = 'ready' WHERE id = ? AND workspace_id = ?").bind(item.count, now, item.source_id, workspaceId)),
      ...themeCounts.results.map((item) => db.prepare("UPDATE themes SET signal_count = ?, source_count = ?, confidence = ?, status = CASE WHEN status = 'reviewed' THEN status ELSE 'needs_review' END, updated_at = ? WHERE id = ? AND workspace_id = ?").bind(item.signal_count, item.source_count, item.confidence, now, item.theme_id, workspaceId)),
      db.prepare("UPDATE ingestion_runs SET status = ?, stage = 'themes_ready', completed_at = ? WHERE id = ? AND workspace_id = ?").bind(quarantined > 0 ? "partial" : "completed", now, runId, workspaceId),
    ]);
    await audit(workspaceId, user.userId, "import.completed", "ingestion_run", runId, { received, accepted, duplicates, quarantined });
    return Response.json({ runId, status: quarantined > 0 ? "partial" : "completed", received, accepted, duplicates, quarantined });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Import could not be completed." }, { status: 400 });
  }
}
