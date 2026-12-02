import { getChatGPTUser } from "@/app/chatgpt-auth";
import { database, ensureWorkspace } from "@/lib/persistence";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  const workspaceId = await ensureWorkspace(user);
  const db = database();
  const [sources, runs, themes, prds, opportunities, totals, evaluations] = await Promise.all([
    db.prepare("SELECT * FROM sources WHERE workspace_id = ? ORDER BY name").bind(workspaceId).all(),
    db.prepare("SELECT * FROM ingestion_runs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 10").bind(workspaceId).all(),
    db.prepare("SELECT * FROM themes WHERE workspace_id = ? AND status != 'superseded' ORDER BY signal_count DESC, name").bind(workspaceId).all(),
    db.prepare("SELECT * FROM prds WHERE workspace_id = ? ORDER BY updated_at DESC LIMIT 20").bind(workspaceId).all(),
    db.prepare(
      `SELECT o.*, r.reach, r.impact, r.confidence AS rice_confidence, r.effort, r.score, r.version AS rice_version
       FROM opportunities o
       LEFT JOIN rice_assessments r ON r.id = (
         SELECT id FROM rice_assessments WHERE opportunity_id = o.id ORDER BY version DESC LIMIT 1
       )
       WHERE o.workspace_id = ? ORDER BY COALESCE(r.score, 0) DESC`,
    ).bind(workspaceId).all(),
    db.prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) AS accepted,
        SUM(CASE WHEN status = 'duplicate' THEN 1 ELSE 0 END) AS duplicates,
        SUM(CASE WHEN status = 'quarantined' THEN 1 ELSE 0 END) AS quarantined
       FROM signals WHERE workspace_id = ?`,
    ).bind(workspaceId).first(),
    db.prepare("SELECT * FROM evaluation_runs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 5").bind(workspaceId).all(),
  ]);

  return Response.json({
    workspace: { id: workspaceId, name: "SignalFlow Internal", role: "admin" },
    user: { email: user.email, displayName: user.displayName },
    sources: sources.results,
    runs: runs.results,
    themes: themes.results,
    prds: prds.results,
    opportunities: opportunities.results,
    totals: totals ?? { total: 0, accepted: 0, duplicates: 0, quarantined: 0 },
    evaluations: evaluations.results,
  });
}
