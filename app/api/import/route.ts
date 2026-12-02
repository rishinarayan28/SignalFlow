import { getChatGPTUser } from "@/app/chatgpt-auth";
import { classifySignal, sourceCatalog, sourceIdForCategory } from "@/lib/catalog";
import { parseSignalCsv } from "@/lib/csv";
import { audit, bucket, database, requireRole, sha256 } from "@/lib/persistence";

export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_RECORDS = 15000;
const BATCH_SIZE = 75;

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor", "contributor"]);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ error: "Choose a CSV file to import." }, { status: 400 });
    if (!file.name.toLowerCase().endsWith(".csv")) return Response.json({ error: "Only CSV imports are supported in this build." }, { status: 400 });
    if (file.size > MAX_FILE_BYTES) return Response.json({ error: "The import exceeds the 8 MB safety limit." }, { status: 413 });

    const text = await file.text();
    const rows = parseSignalCsv(text);
    if (rows.length === 0) return Response.json({ error: "The CSV contains no records." }, { status: 400 });
    if (rows.length > MAX_RECORDS) return Response.json({ error: `Imports are limited to ${MAX_RECORDS.toLocaleString()} records per run.` }, { status: 413 });

    const db = database();
    const runId = crypto.randomUUID();
    const now = new Date().toISOString();
    const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const rawObjectKey = `raw/${workspaceId}/${runId}/${safeFileName}`;
    await bucket().put(rawObjectKey, new TextEncoder().encode(text), {
      httpMetadata: { contentType: file.type || "text/csv" },
      customMetadata: { uploadedBy: user.userId, workspaceId },
    });

    await db.prepare(
      `INSERT INTO ingestion_runs
       (id, workspace_id, source_id, file_name, raw_object_key, status, stage, received_count, created_by, created_at, started_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(runId, workspaceId, "multi-source", file.name, rawObjectKey, "processing", "deduplication", rows.length, user.userId, now, now).run();

    const existing = await db.prepare(
      "SELECT id, source_id, external_id, content_hash FROM signals WHERE workspace_id = ?",
    ).bind(workspaceId).all<{ id: string; source_id: string; external_id: string; content_hash: string }>();
    const knownExternal = new Set(existing.results.map((item) => `${item.source_id}|${item.external_id}`));
    const knownHashes = new Map(existing.results.map((item) => [item.content_hash, item.id]));
    const allowedCategories = new Set(sourceCatalog.map((source) => source.category));
    const hashes = await Promise.all(rows.map((row) => sha256(row.body.trim().toLowerCase())));

    let accepted = 0;
    let duplicates = 0;
    let quarantined = 0;
    const statements: D1PreparedStatement[] = [];

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const sourceId = sourceIdForCategory(row.sourceCategory);
      const contentHash = hashes[index];
      const signalId = crypto.randomUUID();
      const externalKey = `${sourceId}|${row.externalId}`;

      if (!row.externalId || !row.body || !allowedCategories.has(row.sourceCategory as never)) {
        quarantined += 1;
        continue;
      }
      if (knownExternal.has(externalKey)) {
        duplicates += 1;
        continue;
      }

      const duplicateOfId = knownHashes.get(contentHash) ?? null;
      const classification = classifySignal(`${row.title} ${row.body}`);
      const status = duplicateOfId ? "duplicate" : "accepted";
      if (duplicateOfId) duplicates += 1;
      else accepted += 1;

      statements.push(
        db.prepare(
          `INSERT INTO signals
           (id, workspace_id, source_id, ingestion_run_id, external_id, source_category, title, body,
            occurred_at, account_hash, segment, product_area, content_hash, duplicate_of_id, theme_id,
            theme_confidence, status, raw_object_key, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(
          signalId,
          workspaceId,
          sourceId,
          runId,
          row.externalId,
          row.sourceCategory,
          row.title || null,
          row.body,
          row.occurredAt || null,
          row.accountHash || null,
          row.segment || null,
          row.productArea || null,
          contentHash,
          duplicateOfId,
          classification.theme.id,
          classification.confidence,
          status,
          rawObjectKey,
          now,
        ),
      );
      knownExternal.add(externalKey);
      if (!duplicateOfId) knownHashes.set(contentHash, signalId);
    }

    for (let index = 0; index < statements.length; index += BATCH_SIZE) {
      await db.batch(statements.slice(index, index + BATCH_SIZE));
    }

    const sourceCounts = await db.prepare(
      "SELECT source_id, COUNT(*) AS count FROM signals WHERE workspace_id = ? GROUP BY source_id",
    ).bind(workspaceId).all<{ source_id: string; count: number }>();
    const themeCounts = await db.prepare(
      `SELECT theme_id, COUNT(*) AS signal_count, COUNT(DISTINCT source_category) AS source_count,
              AVG(theme_confidence) AS confidence
       FROM signals WHERE workspace_id = ? AND status = 'accepted' AND theme_id IS NOT NULL GROUP BY theme_id`,
    ).bind(workspaceId).all<{ theme_id: string; signal_count: number; source_count: number; confidence: number }>();

    const completedAt = new Date().toISOString();
    const updates = [
      ...sourceCounts.results.map((item) =>
        db.prepare("UPDATE sources SET record_count = ?, last_synced_at = ?, status = 'ready' WHERE id = ? AND workspace_id = ?")
          .bind(item.count, completedAt, item.source_id, workspaceId),
      ),
      ...themeCounts.results.map((item) =>
        db.prepare(
          "UPDATE themes SET signal_count = ?, source_count = ?, confidence = ?, status = CASE WHEN status = 'reviewed' THEN status ELSE 'needs_review' END, updated_at = ? WHERE id = ? AND workspace_id = ?",
        ).bind(item.signal_count, item.source_count, item.confidence, completedAt, item.theme_id, workspaceId),
      ),
      db.prepare(
        `UPDATE ingestion_runs SET status = ?, stage = ?, accepted_count = ?, duplicate_count = ?, quarantined_count = ?, completed_at = ? WHERE id = ?`,
      ).bind(quarantined > 0 ? "partial" : "completed", "themes_ready", accepted, duplicates, quarantined, completedAt, runId),
    ];
    await db.batch(updates);
    await audit(workspaceId, user.userId, "import.completed", "ingestion_run", runId, {
      fileName: file.name,
      received: rows.length,
      accepted,
      duplicates,
      quarantined,
    });

    return Response.json({
      runId,
      status: quarantined > 0 ? "partial" : "completed",
      received: rows.length,
      accepted,
      duplicates,
      quarantined,
      rawObjectKey,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Import failed.";
    return Response.json({ error: message }, { status: 400 });
  }
}
