import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: text("created_at").notNull(),
});

export const memberships = sqliteTable(
  "memberships",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    userId: text("user_id").notNull(),
    email: text("email").notNull(),
    role: text("role", { enum: ["admin", "editor", "reviewer", "contributor", "viewer"] }).notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_memberships_workspace_user").on(table.workspaceId, table.userId),
    index("idx_memberships_user").on(table.userId),
  ],
);

export const sources = sqliteTable(
  "sources",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    inputKind: text("input_kind", { enum: ["upload", "connector", "manual"] }).notNull(),
    connectorConfigJson: text("connector_config_json"),
    syncCadence: text("sync_cadence"),
    status: text("status", { enum: ["ready", "syncing", "degraded", "disconnected"] }).notNull(),
    recordCount: integer("record_count").notNull().default(0),
    lastSyncedAt: text("last_synced_at"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_sources_workspace_status").on(table.workspaceId, table.status)],
);

export const ingestionRuns = sqliteTable(
  "ingestion_runs",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    sourceId: text("source_id").notNull(),
    fileName: text("file_name"),
    rawObjectKey: text("raw_object_key"),
    status: text("status", { enum: ["queued", "validating", "processing", "completed", "partial", "failed", "cancelled"] }).notNull(),
    stage: text("stage").notNull(),
    receivedCount: integer("received_count").notNull().default(0),
    acceptedCount: integer("accepted_count").notNull().default(0),
    duplicateCount: integer("duplicate_count").notNull().default(0),
    quarantinedCount: integer("quarantined_count").notNull().default(0),
    failedCount: integer("failed_count").notNull().default(0),
    errorMessage: text("error_message"),
    startedAt: text("started_at"),
    completedAt: text("completed_at"),
    createdBy: text("created_by").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("idx_runs_workspace_created").on(table.workspaceId, table.createdAt),
    index("idx_runs_source_status").on(table.sourceId, table.status),
  ],
);

export const themes = sqliteTable(
  "themes",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    name: text("name").notNull(),
    summary: text("summary").notNull(),
    status: text("status", { enum: ["candidate", "needs_review", "reviewed", "rejected", "superseded"] }).notNull(),
    confidence: real("confidence").notNull(),
    signalCount: integer("signal_count").notNull().default(0),
    sourceCount: integer("source_count").notNull().default(0),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("idx_themes_workspace_status").on(table.workspaceId, table.status),
    uniqueIndex("idx_themes_workspace_name").on(table.workspaceId, table.name),
  ],
);

export const signals = sqliteTable(
  "signals",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    sourceId: text("source_id").notNull(),
    ingestionRunId: text("ingestion_run_id").notNull(),
    externalId: text("external_id").notNull(),
    sourceCategory: text("source_category").notNull(),
    title: text("title"),
    body: text("body").notNull(),
    occurredAt: text("occurred_at"),
    accountHash: text("account_hash"),
    segment: text("segment"),
    productArea: text("product_area"),
    contentHash: text("content_hash").notNull(),
    duplicateOfId: text("duplicate_of_id"),
    themeId: text("theme_id"),
    themeConfidence: real("theme_confidence"),
    status: text("status", { enum: ["accepted", "duplicate", "quarantined", "excluded"] }).notNull(),
    rawObjectKey: text("raw_object_key"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_signals_source_external").on(table.sourceId, table.externalId),
    index("idx_signals_workspace_theme").on(table.workspaceId, table.themeId),
    index("idx_signals_workspace_hash").on(table.workspaceId, table.contentHash),
    index("idx_signals_run_status").on(table.ingestionRunId, table.status),
  ],
);

export const opportunities = sqliteTable(
  "opportunities",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    themeId: text("theme_id").notNull(),
    title: text("title").notNull(),
    status: text("status", { enum: ["draft", "prioritized", "archived"] }).notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("idx_opportunities_workspace_status").on(table.workspaceId, table.status)],
);

export const riceAssessments = sqliteTable(
  "rice_assessments",
  {
    id: text("id").primaryKey(),
    opportunityId: text("opportunity_id").notNull(),
    reach: real("reach").notNull(),
    impact: real("impact").notNull(),
    confidence: real("confidence").notNull(),
    effort: real("effort").notNull(),
    score: real("score").notNull(),
    horizon: text("horizon").notNull(),
    effortUnit: text("effort_unit").notNull(),
    rationale: text("rationale"),
    version: integer("version").notNull(),
    confirmedBy: text("confirmed_by").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_rice_opportunity_version").on(table.opportunityId, table.version)],
);

export const prds = sqliteTable(
  "prds",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    opportunityId: text("opportunity_id").notNull(),
    title: text("title").notNull(),
    status: text("status", { enum: ["draft", "in_review", "changes_requested", "approved", "superseded", "archived"] }).notNull(),
    currentVersion: integer("current_version").notNull().default(1),
    createdBy: text("created_by").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("idx_prds_workspace_status").on(table.workspaceId, table.status)],
);

export const prdVersions = sqliteTable(
  "prd_versions",
  {
    id: text("id").primaryKey(),
    prdId: text("prd_id").notNull(),
    version: integer("version").notNull(),
    parentVersionId: text("parent_version_id"),
    contentJson: text("content_json").notNull(),
    citationsJson: text("citations_json").notNull(),
    evidenceSnapshotJson: text("evidence_snapshot_json").notNull(),
    generatorConfigJson: text("generator_config_json").notNull(),
    changeSummary: text("change_summary"),
    createdBy: text("created_by").notNull(),
    approvedBy: text("approved_by"),
    approvedAt: text("approved_at"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_prd_versions_prd_version").on(table.prdId, table.version),
    index("idx_prd_versions_prd_created").on(table.prdId, table.createdAt),
  ],
);

export const evaluationRuns = sqliteTable(
  "evaluation_runs",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    datasetName: text("dataset_name").notNull(),
    sampleCount: integer("sample_count").notNull(),
    agreement: real("agreement").notNull(),
    macroF1: real("macro_f1").notNull(),
    configuration: text("configuration").notNull(),
    status: text("status", { enum: ["running", "passed", "failed"] }).notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_evaluations_workspace_created").on(table.workspaceId, table.createdAt)],
);

export const auditEvents = sqliteTable(
  "audit_events",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    actorId: text("actor_id").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    detailsJson: text("details_json").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_audit_workspace_created").on(table.workspaceId, table.createdAt)],
);
