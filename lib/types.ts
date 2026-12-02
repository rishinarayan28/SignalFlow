export type SourceRecord = {
  id: string;
  name: string;
  category: string;
  input_kind: "upload" | "connector" | "manual";
  connector_config_json: string | null;
  sync_cadence: string | null;
  status: "ready" | "syncing" | "degraded" | "disconnected";
  record_count: number;
  last_synced_at: string | null;
};

export type IngestionRunRecord = {
  id: string;
  file_name: string | null;
  status: "queued" | "validating" | "processing" | "completed" | "partial" | "failed" | "cancelled";
  stage: string;
  received_count: number;
  accepted_count: number;
  duplicate_count: number;
  quarantined_count: number;
  failed_count: number;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
};

export type ThemeRecord = {
  id: string;
  name: string;
  summary: string;
  status: "candidate" | "needs_review" | "reviewed" | "rejected" | "superseded";
  confidence: number;
  signal_count: number;
  source_count: number;
  version: number;
  updated_at: string;
};

export type EvidenceRecord = {
  id: string;
  external_id: string;
  source_category: string;
  title: string | null;
  body: string;
  occurred_at: string | null;
  segment: string | null;
  product_area: string | null;
  theme_confidence: number;
};

export type OpportunityRecord = {
  id: string;
  theme_id: string;
  title: string;
  status: string;
  reach: number | null;
  impact: number | null;
  rice_confidence: number | null;
  effort: number | null;
  score: number | null;
  rice_version: number | null;
  updated_at: string;
};

export type PrdRecord = {
  id: string;
  opportunity_id: string;
  title: string;
  status: "draft" | "in_review" | "changes_requested" | "approved" | "superseded" | "archived";
  current_version: number;
  created_at: string;
  updated_at: string;
};

export type EvaluationRecord = {
  id: string;
  dataset_name: string;
  sample_count: number;
  agreement: number;
  macro_f1: number;
  configuration: string;
  status: "running" | "passed" | "failed";
  created_at: string;
};

export type DashboardData = {
  workspace: { id: string; name: string; role: string };
  user: { email: string; displayName: string };
  sources: SourceRecord[];
  runs: IngestionRunRecord[];
  themes: ThemeRecord[];
  prds: PrdRecord[];
  opportunities: OpportunityRecord[];
  totals: { total: number; accepted: number; duplicates: number; quarantined: number };
  evaluations: EvaluationRecord[];
};
