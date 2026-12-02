import { getChatGPTUser } from "@/app/chatgpt-auth";
import { audit, bucket, database, requireRole } from "@/lib/persistence";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });
  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor", "contributor"]);
    const input = (await request.json()) as { fileName?: string; total?: number; size?: number };
    const total = Number(input.total);
    if (!input.fileName || !(total > 0) || total > 15000) throw new Error("Use a named dataset containing 1-15,000 records.");
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "-");
    const manifestKey = `raw/${workspaceId}/${id}/manifest.json`;
    await bucket().put(manifestKey, JSON.stringify({ fileName: safeName, records: total, size: Number(input.size ?? 0), createdAt: now, uploadedBy: user.userId }), {
      httpMetadata: { contentType: "application/json" },
      customMetadata: { workspaceId, runId: id },
    });
    await database().prepare(
      `INSERT INTO ingestion_runs
       (id, workspace_id, source_id, file_name, raw_object_key, status, stage, received_count, created_by, created_at, started_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, workspaceId, "multi-source", input.fileName, manifestKey, "processing", "receiving_chunks", total, user.userId, now, now).run();
    await audit(workspaceId, user.userId, "import.started", "ingestion_run", id, { fileName: input.fileName, total });
    return Response.json({ runId: id, chunkSize: 75, status: "processing" });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Import could not be started." }, { status: 400 });
  }
}
