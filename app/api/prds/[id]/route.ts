import { getChatGPTUser } from "@/app/chatgpt-auth";
import { database, requireRole } from "@/lib/persistence";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor", "reviewer", "contributor", "viewer"]);
    const { id } = await context.params;
    const db = database();
    const prd = await db.prepare(
      `SELECT p.*, o.theme_id, o.status AS opportunity_status,
              r.reach, r.impact, r.confidence AS rice_confidence, r.effort, r.score, r.horizon, r.effort_unit
       FROM prds p
       JOIN opportunities o ON o.id = p.opportunity_id
       LEFT JOIN rice_assessments r ON r.id = (
         SELECT id FROM rice_assessments WHERE opportunity_id = o.id ORDER BY version DESC LIMIT 1
       )
       WHERE p.id = ? AND p.workspace_id = ?`,
    ).bind(id, workspaceId).first<Record<string, unknown>>();
    if (!prd) return Response.json({ error: "PRD not found." }, { status: 404 });
    const versions = await db.prepare("SELECT * FROM prd_versions WHERE prd_id = ? ORDER BY version DESC").bind(id).all<Record<string, unknown>>();
    return Response.json({ prd, versions: versions.results });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "PRD could not be loaded." }, { status: 400 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor"]);
    const { id } = await context.params;
    const input = (await request.json()) as { content?: Record<string, unknown>; changeSummary?: string };
    if (!input.content || typeof input.content !== "object") return Response.json({ error: "Updated PRD content is required." }, { status: 400 });

    const db = database();
    const prd = await db.prepare("SELECT * FROM prds WHERE id = ? AND workspace_id = ?").bind(id, workspaceId).first<{ current_version: number; status: string }>();
    if (!prd) return Response.json({ error: "PRD not found." }, { status: 404 });
    const parent = await db.prepare("SELECT * FROM prd_versions WHERE prd_id = ? AND version = ?").bind(id, prd.current_version).first<Record<string, unknown>>();
    if (!parent) return Response.json({ error: "Current PRD version not found." }, { status: 409 });

    const version = prd.current_version + 1;
    const versionId = crypto.randomUUID();
    const now = new Date().toISOString();
    await db.batch([
      db.prepare("INSERT INTO prd_versions (id, prd_id, version, parent_version_id, content_json, citations_json, evidence_snapshot_json, generator_config_json, change_summary, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(versionId, id, version, parent.id, JSON.stringify(input.content), parent.citations_json, parent.evidence_snapshot_json, parent.generator_config_json, input.changeSummary?.trim() || "Human-authored revision", user.userId, now),
      db.prepare("UPDATE prds SET current_version = ?, status = 'draft', updated_at = ? WHERE id = ? AND workspace_id = ?")
        .bind(version, now, id, workspaceId),
    ]);
    const { audit } = await import("@/lib/persistence");
    await audit(workspaceId, user.userId, "prd.version_created", "prd", id, { version, parentVersion: prd.current_version, previousStatus: prd.status });
    return Response.json({ id, version, status: "draft" });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "PRD version could not be saved." }, { status: 400 });
  }
}
