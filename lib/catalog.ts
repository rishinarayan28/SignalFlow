export const WORKSPACE_ID = "workspace-internal";

export const sourceCatalog = [
  { id: "source-customer-interviews", category: "customer_interviews", name: "Customer interviews" },
  { id: "source-support-tickets", category: "support_tickets", name: "Support tickets" },
  { id: "source-surveys-nps", category: "surveys_nps", name: "Surveys and NPS" },
  { id: "source-crm-sales-notes", category: "crm_sales_notes", name: "CRM and sales notes" },
  { id: "source-app-reviews", category: "app_reviews", name: "App reviews" },
  { id: "source-issues-analytics", category: "issues_analytics", name: "Issues and analytics" },
] as const;

export const themeCatalog = [
  {
    id: "theme-onboarding-mapping",
    key: "onboarding_mapping",
    name: "Onboarding setup takes too long",
    summary: "Admins struggle to connect their first data source and validate mappings.",
    keywords: ["column mapping", "required fields", "guided import", "onboarding", "file mapper"],
  },
  {
    id: "theme-evidence-exports",
    key: "evidence_exports",
    name: "Exports lose evidence context",
    summary: "Shared reports do not preserve direct links to supporting customer evidence.",
    keywords: ["exported report", "markdown export", "stakeholders receive", "shared document", "original evidence link"],
  },
  {
    id: "theme-duplicate-feedback",
    key: "duplicate_feedback",
    name: "Duplicate feedback inflates priority",
    summary: "Repeated imports and forwarded tickets distort reach estimates.",
    keywords: ["forwarded support", "repeated imports", "duplicate groups", "similar wording", "counted twice"],
  },
  {
    id: "theme-version-review",
    key: "version_review",
    name: "Review handoffs are difficult to audit",
    summary: "Leads cannot quickly identify what changed between PRD revisions.",
    keywords: ["reviewer cannot tell", "approval history", "comments are resolved", "approved document", "section-level diff"],
  },
  {
    id: "theme-search-filters",
    key: "search_filters",
    name: "Finding relevant evidence is slow",
    summary: "Teams need precise search, filters, and counter-evidence while reviewing themes.",
    keywords: ["filters for source", "keyword search", "narrow evidence", "counter-evidence", "rank the most relevant"],
  },
  {
    id: "theme-performance-latency",
    key: "performance_latency",
    name: "Large analysis runs feel unpredictable",
    summary: "Long analysis jobs need progress, checkpoints, and safe recovery.",
    keywords: ["large import", "stage progress", "ten-thousand-record", "failed batch", "clustering"],
  },
  {
    id: "theme-role-permissions",
    key: "role_permissions",
    name: "Permissions are too broad",
    summary: "Teams need role and project boundaries for signals, reviews, and exports.",
    keywords: ["contributors should", "project-level access", "reviewers need", "connector credentials", "underlying evidence records"],
  },
  {
    id: "theme-integration-reliability",
    key: "integration_reliability",
    name: "Source sync failures are hard to recover",
    summary: "Connector failures need checkpoints, idempotency, and actionable recovery.",
    keywords: ["connector token", "rate limits", "schema change", "webhook", "previous cursor"],
  },
  {
    id: "theme-citation-quality",
    key: "citation_quality",
    name: "Generated claims need stronger citations",
    summary: "PRD claims must resolve to exact, permission-valid evidence passages.",
    keywords: ["numerical claim", "exact passage", "needs evidence", "ai proposal", "cited excerpt"],
  },
  {
    id: "theme-rice-scoring",
    key: "rice_scoring",
    name: "RICE assumptions are inconsistent",
    summary: "RICE inputs need consistent units, evidence, ownership, and history.",
    keywords: ["time horizons", "impact and confidence", "inflating reach", "rice input", "priority rank"],
  },
  {
    id: "theme-multilingual",
    key: "multilingual",
    name: "Non-English feedback is underrepresented",
    summary: "Language handling must preserve original evidence and expose unsupported states.",
    keywords: ["international feedback", "language detection", "translated excerpts", "multilingual", "english-first"],
  },
  {
    id: "theme-notification-overload",
    key: "notification_overload",
    name: "Review notifications create noise",
    summary: "Reviewers need actionable notifications instead of alerts for every change.",
    keywords: ["too many alerts", "notifications should", "digest", "stay quiet", "approval request"],
  },
] as const;

export function classifySignal(text: string) {
  const normalized = text.toLowerCase();
  let best: (typeof themeCatalog)[number] = themeCatalog[0];
  let matches = -1;

  for (const theme of themeCatalog) {
    const score = theme.keywords.reduce(
      (total, keyword) => total + (normalized.includes(keyword) ? 1 : 0),
      0,
    );
    if (score > matches) {
      best = theme;
      matches = score;
    }
  }

  return {
    theme: best,
    confidence: matches <= 0 ? 0.58 : Math.min(0.98, 0.78 + matches * 0.06),
  };
}

export function sourceIdForCategory(category: string) {
  return sourceCatalog.find((source) => source.category === category)?.id ?? "source-unknown";
}
