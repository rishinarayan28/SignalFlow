import { getChatGPTUser } from "@/app/chatgpt-auth";
import { audit, database, requireRole } from "@/lib/persistence";

export const dynamic = "force-dynamic";

const statusByAction = {
  mark_reviewed: "reviewed",
  reopen: "needs_review",
  reject: "rejected",
} as const;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor", "reviewer", "contributor", "viewer"]);
    const { id } = await context.params;
    const db = database();
    const [theme, evidence] = await Promise.all([
      db.prepare("SELECT * FROM themes WHERE id = ? AND workspace_id = ?").bind(id, workspaceId).first(),
      db.prepare(
        `SELECT id, external_id, source_category, title, body, occurred_at, segment, product_area, theme_confidence
         FROM signals WHERE workspace_id = ? AND theme_id = ? AND status = 'accepted'
         ORDER BY theme_confidence DESC, occurred_at DESC LIMIT 12`,
      ).bind(workspaceId, id).all(),
    ]);
    if (!theme) return Response.json({ error: "Theme not found" }, { status: 404 });
    return Response.json({ theme, evidence: evidence.results });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Theme could not be loaded." }, { status: 400 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor"]);
    const { id } = await context.params;
    const body = (await request.json()) as { action?: keyof typeof statusByAction; name?: string };
    const db = database();
    const current = await db.prepare("SELECT * FROM themes WHERE id = ? AND workspace_id = ?").bind(id, workspaceId).first<Record<string, unknown>>();
    if (!current) return Response.json({ error: "Theme not found" }, { status: 404 });

    if (body.name?.trim()) {
      await db.prepare("UPDATE themes SET name = ?, version = version + 1, updated_at = ? WHERE id = ? AND workspace_id = ?")
        .bind(body.name.trim(), new Date().toISOString(), id, workspaceId).run();
      await audit(workspaceId, user.userId, "theme.renamed", "theme", id, { previousName: current.name, name: body.name.trim() });
    }

    if (body.action) {
      const status = statusByAction[body.action];
      await db.prepare("UPDATE themes SET status = ?, version = version + 1, updated_at = ? WHERE id = ? AND workspace_id = ?")
        .bind(status, new Date().toISOString(), id, workspaceId).run();
      await audit(workspaceId, user.userId, `theme.${body.action}`, "theme", id, { previousStatus: current.status, status });
    }

    const updated = await db.prepare("SELECT * FROM themes WHERE id = ? AND workspace_id = ?").bind(id, workspaceId).first();
    return Response.json({ theme: updated });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Theme update failed." }, { status: 400 });
  }
}
