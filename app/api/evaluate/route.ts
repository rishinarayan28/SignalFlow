import { getChatGPTUser } from "@/app/chatgpt-auth";
import { classifySignal, themeCatalog } from "@/lib/catalog";
import { parseCsv } from "@/lib/csv";
import { audit, database, requireRole } from "@/lib/persistence";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  try {
    const { workspaceId } = await requireRole(user, ["admin", "editor", "reviewer"]);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ error: "Choose the labelled evaluation CSV." }, { status: 400 });
    const [header = [], ...rows] = parseCsv(await file.text());
    const positions = new Map(header.map((name, index) => [name.trim(), index]));
    for (const field of ["body", "primary_theme", "split"]) {
      if (!positions.has(field)) throw new Error(`Missing required column: ${field}`);
    }
    const bodyIndex = positions.get("body")!;
    const themeIndex = positions.get("primary_theme")!;
    const splitIndex = positions.get("split")!;
    const labelled = rows.filter((row) => row[bodyIndex]?.trim() && row[themeIndex]?.trim());
    if (labelled.length < 600) throw new Error("The evaluation set must contain at least 600 labelled records.");

    const perTheme = new Map<string, { tp: number; fp: number; fn: number; support: number }>();
    for (const theme of themeCatalog) perTheme.set(theme.key, { tp: 0, fp: 0, fn: 0, support: 0 });
    let correct = 0;
    let lockedCorrect = 0;
    let lockedTotal = 0;
    for (const row of labelled) {
      const expected = row[themeIndex];
      const predicted = classifySignal(row[bodyIndex]).theme.key;
      if (predicted === expected) correct += 1;
      if (row[splitIndex] === "locked_test") {
        lockedTotal += 1;
        if (predicted === expected) lockedCorrect += 1;
      }
      for (const theme of themeCatalog) {
        const stats = perTheme.get(theme.key)!;
        if (expected === theme.key) stats.support += 1;
        if (predicted === theme.key && expected === theme.key) stats.tp += 1;
        else if (predicted === theme.key) stats.fp += 1;
        else if (expected === theme.key) stats.fn += 1;
      }
    }

    const themeMetrics = [...perTheme.entries()].map(([theme, stats]) => {
      const precision = stats.tp / Math.max(1, stats.tp + stats.fp);
      const recall = stats.tp / Math.max(1, stats.tp + stats.fn);
      const f1 = (2 * precision * recall) / Math.max(0.0001, precision + recall);
      return { theme, support: stats.support, precision, recall, f1 };
    });
    const agreement = correct / labelled.length;
    const lockedAgreement = lockedCorrect / Math.max(1, lockedTotal);
    const macroF1 = themeMetrics.reduce((total, metric) => total + metric.f1, 0) / themeMetrics.length;
    const id = crypto.randomUUID();
    const status = lockedAgreement >= 0.88 ? "passed" : "failed";
    await database().prepare("INSERT INTO evaluation_runs (id, workspace_id, dataset_name, sample_count, agreement, macro_f1, configuration, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, workspaceId, file.name, labelled.length, lockedAgreement, macroF1, "deterministic-keyword-v1", status, new Date().toISOString()).run();
    await audit(workspaceId, user.userId, "evaluation.completed", "evaluation_run", id, { sampleCount: labelled.length, agreement, lockedAgreement, macroF1, status });

    return Response.json({ id, status, sampleCount: labelled.length, agreement, lockedAgreement, macroF1, lockedTotal, themeMetrics });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Evaluation failed." }, { status: 400 });
  }
}
