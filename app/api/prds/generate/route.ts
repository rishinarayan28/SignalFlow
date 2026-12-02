import { getChatGPTUser } from "@/app/chatgpt-auth";
import { audit, database, requireRole } from "@/lib/persistence";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor"]);
    const { themeId } = (await request.json()) as { themeId?: string };
    if (!themeId) return Response.json({ error: "Choose a reviewed theme." }, { status: 400 });

    const db = database();
    const theme = await db.prepare("SELECT * FROM themes WHERE id = ? AND workspace_id = ?")
      .bind(themeId, workspaceId)
      .first<{ id: string; name: string; summary: string; status: string; confidence: number; signal_count: number }>();
    if (!theme) return Response.json({ error: "Theme not found." }, { status: 404 });
    if (theme.status !== "reviewed") return Response.json({ error: "Review this theme before generating a PRD." }, { status: 409 });

    const evidence = await db.prepare(
      `SELECT id, external_id, source_category, title, body, occurred_at, theme_confidence
       FROM signals WHERE workspace_id = ? AND theme_id = ? AND status = 'accepted'
       ORDER BY theme_confidence DESC, occurred_at DESC LIMIT 8`,
    ).bind(workspaceId, themeId).all<Record<string, unknown>>();
    if (evidence.results.length < 3) return Response.json({ error: "At least three accepted evidence records are required." }, { status: 409 });

    const now = new Date().toISOString();
    const opportunityId = crypto.randomUUID();
    const riceId = crypto.randomUUID();
    const prdId = crypto.randomUUID();
    const versionId = crypto.randomUUID();
    const reach = Math.max(theme.signal_count, 1);
    const impact = 2;
    const confidence = Number(theme.confidence.toFixed(2));
    const effort = 6;
    const score = Number(((reach * impact * confidence) / effort).toFixed(2));
    const citations = evidence.results.map((item, index) => ({
      id: `C${index + 1}`,
      signalId: item.id,
      externalId: item.external_id,
      sourceCategory: item.source_category,
      excerpt: String(item.body).slice(0, 280),
      occurredAt: item.occurred_at,
    }));
    const content = {
      summary: `${theme.name} is supported by ${theme.signal_count.toLocaleString()} normalized signals. This draft converts the reviewed evidence into a testable product response.`,
      problem: `${theme.summary} The current workflow increases manual effort and weakens reviewer confidence. [C1]`,
      users: ["Product managers", "Product operations analysts", "Product leads and reviewers"],
      goals: [
        "Reduce the time required to complete the affected workflow.",
        "Keep every material requirement traceable to reviewed evidence.",
        "Measure adoption, completion, and reviewer confidence after rollout.",
      ],
      nonGoals: ["Autonomous product approval", "Changing upstream source data", "Replacing delivery-management tools"],
      requirements: [
        { priority: "P0", text: `Provide a guided workflow addressing: ${theme.name}.`, citations: ["C1", "C2"] },
        { priority: "P0", text: "Expose clear progress, validation, and recoverable error states.", citations: ["C2", "C3"] },
        { priority: "P0", text: "Preserve evidence lineage and role-based access through review and export.", citations: ["C1", "C3"] },
        { priority: "P1", text: "Instrument completion, abandonment, and correction behavior by segment.", citations: ["C4"] },
      ],
      successMetrics: [
        "Median task-completion time improves by at least 30% in the pilot cohort.",
        "At least 80% of pilot users complete the workflow without assisted support.",
        "100% of evidence-derived PRD claims retain valid citations.",
      ],
      risks: [
        "Source selection bias may overstate the affected population.",
        "Duplicate records may inflate reach if grouping is overridden incorrectly.",
        "Low evidence coverage requires a reviewer decision before launch.",
      ],
      openQuestions: ["Which pilot teams should receive the first release?", "What is the current baseline completion time?"],
    };

    await db.batch([
      db.prepare("INSERT INTO opportunities (id, workspace_id, theme_id, title, status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(opportunityId, workspaceId, themeId, theme.name, "prioritized", user.userId, now, now),
      db.prepare("INSERT INTO rice_assessments (id, opportunity_id, reach, impact, confidence, effort, score, horizon, effort_unit, rationale, version, confirmed_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(riceId, opportunityId, reach, impact, confidence, effort, score, "next quarter", "person-weeks", "Initial evidence-backed estimate; human confirmation required.", 1, user.userId, now),
      db.prepare("INSERT INTO prds (id, workspace_id, opportunity_id, title, status, current_version, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(prdId, workspaceId, opportunityId, `${theme.name} - PRD`, "draft", 1, user.userId, now, now),
      db.prepare("INSERT INTO prd_versions (id, prd_id, version, parent_version_id, content_json, citations_json, evidence_snapshot_json, generator_config_json, change_summary, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(versionId, prdId, 1, null, JSON.stringify(content), JSON.stringify(citations), JSON.stringify({ themeId, themeVersion: 1, evidenceSignalIds: citations.map((citation) => citation.signalId) }), JSON.stringify({ engine: "deterministic-grounded-v1", mode: "no-key-safe", createdAt: now }), "Initial source-linked draft", user.userId, now),
    ]);
    await audit(workspaceId, user.userId, "prd.generated", "prd", prdId, { themeId, version: 1, citationCount: citations.length, riceScore: score });
    return Response.json({ prdId, version: 1, status: "draft", title: `${theme.name} - PRD` });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "PRD generation failed." }, { status: 400 });
  }
}
