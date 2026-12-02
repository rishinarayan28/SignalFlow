import { getChatGPTUser } from "@/app/chatgpt-auth";
import { classifySignal, sourceCatalog, sourceIdForCategory } from "@/lib/catalog";
import type { SignalCsvRow } from "@/lib/csv";
import { bucket, database, requireRole, sha256 } from "@/lib/persistence";

export const dynamic = "force-dynamic";

const BATCH_SIZE = 75;

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });
  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor", "contributor"]);
    const input = (await request.json()) as { runId?: string; offset?: number; rows?: SignalCsvRow[] };
    const offset = Number(input.offset);
    if (!input.runId || !Number.isInteger(offset) || offset < 0 || !Array.isArray(input.rows) || input.rows.length === 0 || input.rows.length > 75) {
      throw new Error("Each chunk must contain 1-75 records and a valid offset.");
    }
    const db = database();
    const run = await db.prepare("SELECT id, status FROM ingestion_runs WHERE id = ? AND workspace_id = ?").bind(input.runId, workspaceId).first<{ id: string; status: string }>();
    if (!run || !["processing", "partial"].includes(run.status)) throw new Error("The ingestion run is unavailable or closed.");

    const rawObjectKey = `raw/${workspaceId}/${input.runId}/chunks/${String(offset).padStart(6, "0")}.json`;
    const prior = await bucket().head(rawObjectKey);
    if (prior) {
      return Response.json({
        runId: input.runId,
        offset,
        replayed: true,
        accepted: Number(prior.customMetadata?.accepted ?? 0),
        duplicates: Number(prior.customMetadata?.duplicates ?? 0),
        quarantined: Number(prior.customMetadata?.quarantined ?? 0),
      });
    }

    const allowedCategories = new Set<string>(sourceCatalog.map((source) => source.category));
    const hashes = await Promise.all(input.rows.map((row) => sha256(row.body.trim().toLowerCase())));
    const uniqueHashes = [...new Set(hashes)];
    const hashPlaceholders = uniqueHashes.map(() => "?").join(",");
    const existingHashes = uniqueHashes.length
      ? await db.prepare(`SELECT id, content_hash FROM signals WHERE workspace_id = ? AND content_hash IN (${hashPlaceholders})`).bind(workspaceId, ...uniqueHashes).all<{ id: string; content_hash: string }>()
      : { results: [] as { id: string; content_hash: string }[] };
    const knownHashes = new Map(existingHashes.results.map((item) => [item.content_hash, item.id]));

    const existingExternal = new Set<string>();
    for (const source of sourceCatalog) {
      const ids = input.rows.filter((row) => row.sourceCategory === source.category).map((row) => row.externalId).filter(Boolean);
      if (!ids.length) continue;
      const placeholders = ids.map(() => "?").join(",");
      const matches = await db.prepare(`SELECT external_id FROM signals WHERE source_id = ? AND external_id IN (${placeholders})`).bind(source.id, ...ids).all<{ external_id: string }>();
      for (const match of matches.results) existingExternal.add(`${source.id}|${match.external_id}`);
    }

    const now = new Date().toISOString();
    let accepted = 0;
    let duplicates = 0;
    let quarantined = 0;
    const statements: D1PreparedStatement[] = [];

    for (let index = 0; index < input.rows.length; index += 1) {
      const row = input.rows[index];
      const sourceId = sourceIdForCategory(row.sourceCategory);
      const externalKey = `${sourceId}|${row.externalId}`;
      const contentHash = hashes[index];
      if (!row.externalId || !row.body || !allowedCategories.has(row.sourceCategory)) {
        quarantined += 1;
        continue;
      }
      if (existingExternal.has(externalKey)) {
        duplicates += 1;
        continue;
      }
      const signalId = crypto.randomUUID();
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
        ).bind(signalId, workspaceId, sourceId, input.runId, row.externalId, row.sourceCategory, row.title || null, row.body, row.occurredAt || null, row.accountHash || null, row.segment || null, row.productArea || null, contentHash, duplicateOfId, classification.theme.id, classification.confidence, status, rawObjectKey, now),
      );
      existingExternal.add(externalKey);
      if (!duplicateOfId) knownHashes.set(contentHash, signalId);
    }

    for (let index = 0; index < statements.length; index += BATCH_SIZE) await db.batch(statements.slice(index, index + BATCH_SIZE));
    await bucket().put(rawObjectKey, JSON.stringify(input.rows), {
      httpMetadata: { contentType: "application/json" },
      customMetadata: { accepted: String(accepted), duplicates: String(duplicates), quarantined: String(quarantined), offset: String(offset) },
    });
    await db.prepare(
      `UPDATE ingestion_runs SET stage = 'processing_chunks', accepted_count = accepted_count + ?, duplicate_count = duplicate_count + ?, quarantined_count = quarantined_count + ? WHERE id = ? AND workspace_id = ?`,
    ).bind(accepted, duplicates, quarantined, input.runId, workspaceId).run();
    return Response.json({ runId: input.runId, offset, replayed: false, accepted, duplicates, quarantined });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Chunk processing failed." }, { status: 400 });
  }
}
