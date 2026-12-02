import { createWriteStream, mkdirSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { join } from "node:path";

const outputDirectory = join(process.cwd(), "data", "synthetic");
mkdirSync(outputDirectory, { recursive: true });

let seed = 26092026;
function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

function pick(items) {
  return items[Math.floor(random() * items.length)];
}

function csv(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const sources = [
  "customer_interviews",
  "support_tickets",
  "surveys_nps",
  "crm_sales_notes",
  "app_reviews",
  "issues_analytics",
];

const segments = ["startup", "mid_market", "enterprise", "strategic"];

const themeDefinitions = [
  {
    id: "onboarding_mapping",
    name: "Onboarding setup takes too long",
    productArea: "Data ingestion",
    phrases: [
      "The column mapping step is confusing and the validation error does not explain how to fix the import.",
      "Our admin could not finish source setup because required fields were not identified clearly.",
      "A guided import checklist would reduce the time it takes to connect the first data source.",
      "We abandoned onboarding after the file mapper accepted invalid columns without useful guidance.",
    ],
  },
  {
    id: "evidence_exports",
    name: "Exports lose evidence context",
    productArea: "Exports",
    phrases: [
      "The exported report loses the original evidence link, so reviewers cannot verify the claim.",
      "Markdown export should preserve citations and the exact source excerpt.",
      "Stakeholders receive a summary but cannot open the customer record behind each statement.",
      "The shared document needs source context instead of plain generated paragraphs.",
    ],
  },
  {
    id: "duplicate_feedback",
    name: "Duplicate feedback inflates priority",
    productArea: "Signal processing",
    phrases: [
      "Forwarded support tickets are counted twice and make the request look more common than it is.",
      "Repeated imports inflate reach because the same feedback appears in several source exports.",
      "We need reversible duplicate groups before using volume to prioritize an opportunity.",
      "Similar wording from the same account should not count as independent customer evidence.",
    ],
  },
  {
    id: "version_review",
    name: "Review handoffs are difficult to audit",
    productArea: "PRD workflow",
    phrases: [
      "The reviewer cannot tell which requirements changed between the current PRD and the previous draft.",
      "Approval history needs an immutable version and a visible section-level diff.",
      "Comments are resolved but there is no audit trail showing who accepted the final change.",
      "Editing an approved document should create a new draft rather than changing the approved record.",
    ],
  },
  {
    id: "search_filters",
    name: "Finding relevant evidence is slow",
    productArea: "Evidence search",
    phrases: [
      "We need filters for source, segment, date, product area, and review status when inspecting evidence.",
      "Keyword search returns too many results and does not rank the most relevant customer excerpts first.",
      "Researchers need to narrow evidence by enterprise accounts and recent feedback.",
      "The current search makes it difficult to find counter-evidence for a proposed theme.",
    ],
  },
  {
    id: "performance_latency",
    name: "Large analysis runs feel unpredictable",
    productArea: "Processing",
    phrases: [
      "A large import runs for several minutes without stage progress or an estimated completion state.",
      "Users need visible processing checkpoints instead of a spinner during clustering.",
      "The ten-thousand-record analysis should finish quickly and remain usable while jobs run.",
      "A failed batch should retry from its last checkpoint rather than restarting the full import.",
    ],
  },
  {
    id: "role_permissions",
    name: "Permissions are too broad",
    productArea: "Administration",
    phrases: [
      "Contributors should add evidence without receiving permission to approve a PRD.",
      "Project-level access is required because some source records contain confidential customer details.",
      "Reviewers need approval access but should not be able to edit connector credentials.",
      "Exports must respect the permissions of the underlying evidence records.",
    ],
  },
  {
    id: "integration_reliability",
    name: "Source sync failures are hard to recover",
    productArea: "Integrations",
    phrases: [
      "The connector token expired and the next sync restarted without preserving the previous cursor.",
      "Rate limits create partial imports but the run does not show which records were skipped.",
      "A schema change in the source should quarantine affected rows instead of failing the entire job.",
      "We need idempotent retries when a webhook is delivered more than once.",
    ],
  },
  {
    id: "citation_quality",
    name: "Generated claims need stronger citations",
    productArea: "AI generation",
    phrases: [
      "The generated PRD contains a numerical claim that is not supported by the cited excerpt.",
      "Citations should point to an exact passage rather than only the top-level source document.",
      "The draft should say needs evidence when retrieved records do not support a requirement.",
      "A reviewer needs to see whether text came from evidence, user context, or an AI proposal.",
    ],
  },
  {
    id: "rice_scoring",
    name: "RICE assumptions are inconsistent",
    productArea: "Prioritization",
    phrases: [
      "Teams calculate reach across different time horizons, which makes opportunity scores incomparable.",
      "AI suggested impact and confidence values without showing the evidence behind them.",
      "Repeated tickets are inflating reach and changing the priority rank.",
      "A changed RICE input should create history and show who confirmed the new score.",
    ],
  },
  {
    id: "multilingual",
    name: "Non-English feedback is underrepresented",
    productArea: "Signal processing",
    phrases: [
      "International feedback is preserved but excluded from themes because the current analysis is English-first.",
      "We need language detection and a clear unsupported-language status for imported records.",
      "Translated excerpts should retain a link to the original customer wording.",
      "Theme quality drops when multilingual survey responses are mixed without normalization.",
    ],
  },
  {
    id: "notification_overload",
    name: "Review notifications create noise",
    productArea: "Collaboration",
    phrases: [
      "Reviewers receive too many alerts for autosaves and miss the actual approval request.",
      "Notifications should be reserved for changes requested, approval, failure, or required action.",
      "A digest would be more useful than a message for every small theme edit.",
      "The product should stay quiet when a processing run is healthy and unchanged.",
    ],
  },
];

const contexts = [
  "During the weekly product review",
  "While preparing the quarterly roadmap",
  "After importing the latest customer batch",
  "During an enterprise security review",
  "While validating a draft PRD",
  "After the most recent workspace rollout",
];

const impacts = [
  "This delayed the decision by two days.",
  "The team created a manual spreadsheet workaround.",
  "The reviewer asked for the underlying source before approving.",
  "The admin retried the workflow more than once.",
  "The issue affected the entire product operations team.",
  "The customer marked this as a requirement for renewal.",
];

const headers = [
  "external_id",
  "source_category",
  "title",
  "body",
  "occurred_at",
  "account_hash",
  "segment",
  "product_area",
  "ground_truth_theme",
  "is_duplicate_of",
];

const outputPath = join(outputDirectory, "signalflow_10000_signals.csv");
const stream = createWriteStream(outputPath, { encoding: "utf8" });
stream.write(`${headers.join(",")}\n`);

const generated = [];
const sourceTotals = Object.fromEntries(sources.map((source) => [source, 0]));
const themeTotals = Object.fromEntries(themeDefinitions.map((theme) => [theme.id, 0]));

for (let index = 0; index < 10000; index += 1) {
  const theme = themeDefinitions[index % themeDefinitions.length];
  const source = sources[(index * 5 + Math.floor(random() * sources.length)) % sources.length];
  const externalId = `SIG-${String(index + 1).padStart(5, "0")}`;
  const duplicateCandidate = index > 50 && index % 17 === 0 ? generated[index - 37] : null;
  const nearDuplicateCandidate = index > 100 && index % 29 === 0 ? generated[index - 73] : null;
  let body = `${pick(contexts)}, ${pick(theme.phrases)} ${pick(impacts)}`;
  let duplicateOf = "";

  if (duplicateCandidate) {
    body = duplicateCandidate.body;
    duplicateOf = duplicateCandidate.externalId;
  } else if (nearDuplicateCandidate) {
    body = `Follow-up from account ${String((index % 180) + 1).padStart(3, "0")}: ${nearDuplicateCandidate.body}`;
    duplicateOf = nearDuplicateCandidate.externalId;
  } else {
    body += ` Reference ${String(index + 1).padStart(5, "0")}.`;
  }

  const occurred = new Date(Date.UTC(2026, 0, 1) + (index % 250) * 86400000 + (index % 24) * 3600000);
  const row = {
    externalId,
    sourceCategory: source,
    title: `${theme.name} - ${pick(["customer report", "workflow observation", "review note", "priority signal"])}`,
    body,
    occurredAt: occurred.toISOString(),
    accountHash: `acct_${String((index * 13) % 420).padStart(3, "0")}`,
    segment: segments[index % segments.length],
    productArea: theme.productArea,
    groundTruthTheme: theme.id,
    duplicateOf,
  };

  generated.push(row);
  sourceTotals[source] += 1;
  themeTotals[theme.id] += 1;
  stream.write(
    `${[
      row.externalId,
      row.sourceCategory,
      row.title,
      row.body,
      row.occurredAt,
      row.accountHash,
      row.segment,
      row.productArea,
      row.groundTruthTheme,
      row.duplicateOf,
    ].map(csv).join(",")}\n`,
  );
}

stream.end();
await once(stream, "finish");

const evaluationPath = join(outputDirectory, "signalflow_600_labelled_evaluation.csv");
const evaluation = createWriteStream(evaluationPath, { encoding: "utf8" });
evaluation.write("evaluation_id,external_id,source_category,body,primary_theme,split\n");

for (const theme of themeDefinitions) {
  const examples = generated.filter(
    (record) => record.groundTruthTheme === theme.id && !record.duplicateOf,
  );
  for (let index = 0; index < 50; index += 1) {
    const record = examples[(index * 7) % examples.length];
    const split = index < 30 ? "train" : index < 40 ? "development" : "locked_test";
    evaluation.write(
      `${[
        `EVAL-${theme.id}-${String(index + 1).padStart(2, "0")}`,
        record.externalId,
        record.sourceCategory,
        record.body,
        theme.id,
        split,
      ].map(csv).join(",")}\n`,
    );
  }
}

evaluation.end();
await once(evaluation, "finish");

writeFileSync(
  join(outputDirectory, "manifest.json"),
  `${JSON.stringify(
    {
      seed: 26092026,
      generatedAt: "2026-09-20T00:00:00.000Z",
      records: 10000,
      labelledEvaluationRecords: 600,
      sources: sourceTotals,
      themes: themeDefinitions.map((theme) => ({
        id: theme.id,
        name: theme.name,
        records: themeTotals[theme.id],
      })),
      notes: [
        "Synthetic data only; no personal or customer information.",
        "The main dataset includes hidden ground-truth labels for repeatable validation.",
        "The evaluation file has train, development, and locked-test splits.",
      ],
    },
    null,
    2,
  )}\n`,
  "utf8",
);

console.log(`Generated ${generated.length} signals and 600 labelled evaluation records in ${outputDirectory}`);
