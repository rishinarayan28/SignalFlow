import { getChatGPTUser } from "@/app/chatgpt-auth";
import { audit, database, requireRole } from "@/lib/persistence";

export const dynamic = "force-dynamic";

const transition = {
  submit: { status: "in_review", roles: ["admin", "editor"] },
  request_changes: { status: "changes_requested", roles: ["admin", "reviewer"] },
  approve: { status: "approved", roles: ["admin", "reviewer"] },
  archive: { status: "archived", roles: ["admin", "editor"] },
} as const;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  try {
    const { id } = await context.params;
    const { action } = (await request.json()) as { action?: keyof typeof transition };
    if (!action || !transition[action]) return Response.json({ error: "Invalid transition." }, { status: 400 });
    const { workspaceId } = await requireRole(user, [...transition[action].roles]);
    const db = database();
    const prd = await db.prepare("SELECT * FROM prds WHERE id = ? AND workspace_id = ?").bind(id, workspaceId).first<{ current_version: number; status: string }>();
    if (!prd) return Response.json({ error: "PRD not found." }, { status: 404 });
    const now = new Date().toISOString();

    await db.prepare("UPDATE prds SET status = ?, updated_at = ? WHERE id = ? AND workspace_id = ?")
      .bind(transition[action].status, now, id, workspaceId).run();
    if (action === "approve") {
      await db.prepare("UPDATE prd_versions SET approved_by = ?, approved_at = ? WHERE prd_id = ? AND version = ?")
        .bind(user.userId, now, id, prd.current_version).run();
    }
    await audit(workspaceId, user.userId, `prd.${action}`, "prd", id, { previousStatus: prd.status, status: transition[action].status, version: prd.current_version });
    return Response.json({ id, status: transition[action].status, version: prd.current_version });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "PRD transition failed." }, { status: 400 });
  }
}
