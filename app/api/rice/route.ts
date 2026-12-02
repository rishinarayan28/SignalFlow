import { getChatGPTUser } from "@/app/chatgpt-auth";
import { audit, database, requireRole } from "@/lib/persistence";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor"]);
    const input = (await request.json()) as {
      opportunityId?: string;
      reach?: number;
      impact?: number;
      confidence?: number;
      effort?: number;
      rationale?: string;
    };
    if (!input.opportunityId) throw new Error("Opportunity is required.");
    const reach = Number(input.reach);
    const impact = Number(input.impact);
    const confidence = Number(input.confidence);
    const effort = Number(input.effort);
    if (!(reach >= 0) || ![0.25, 0.5, 1, 2, 3].includes(impact) || !(confidence >= 0 && confidence <= 1) || !(effort > 0)) {
      throw new Error("Use valid reach, impact, confidence, and effort values.");
    }

    const db = database();
    const opportunity = await db.prepare("SELECT id FROM opportunities WHERE id = ? AND workspace_id = ?").bind(input.opportunityId, workspaceId).first();
    if (!opportunity) return Response.json({ error: "Opportunity not found." }, { status: 404 });
    const latest = await db.prepare("SELECT COALESCE(MAX(version), 0) AS version FROM rice_assessments WHERE opportunity_id = ?")
      .bind(input.opportunityId).first<{ version: number }>();
    const version = Number(latest?.version ?? 0) + 1;
    const score = Number(((reach * impact * confidence) / effort).toFixed(2));
    const id = crypto.randomUUID();
    await db.prepare("INSERT INTO rice_assessments (id, opportunity_id, reach, impact, confidence, effort, score, horizon, effort_unit, rationale, version, confirmed_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, input.opportunityId, reach, impact, confidence, effort, score, "next quarter", "person-weeks", input.rationale ?? null, version, user.userId, new Date().toISOString()).run();
    await audit(workspaceId, user.userId, "rice.confirmed", "opportunity", input.opportunityId, { version, reach, impact, confidence, effort, score });
    return Response.json({ id, version, score });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "RICE update failed." }, { status: 400 });
  }
}
