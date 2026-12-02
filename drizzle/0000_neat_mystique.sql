CREATE TABLE `audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`details_json` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_audit_workspace_created` ON `audit_events` (`workspace_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `evaluation_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`dataset_name` text NOT NULL,
	`sample_count` integer NOT NULL,
	`agreement` real NOT NULL,
	`macro_f1` real NOT NULL,
	`configuration` text NOT NULL,
	`status` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_evaluations_workspace_created` ON `evaluation_runs` (`workspace_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `ingestion_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`source_id` text NOT NULL,
	`file_name` text,
	`raw_object_key` text,
	`status` text NOT NULL,
	`stage` text NOT NULL,
	`received_count` integer DEFAULT 0 NOT NULL,
	`accepted_count` integer DEFAULT 0 NOT NULL,
	`duplicate_count` integer DEFAULT 0 NOT NULL,
	`quarantined_count` integer DEFAULT 0 NOT NULL,
	`failed_count` integer DEFAULT 0 NOT NULL,
	`error_message` text,
	`started_at` text,
	`completed_at` text,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_runs_workspace_created` ON `ingestion_runs` (`workspace_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_runs_source_status` ON `ingestion_runs` (`source_id`,`status`);--> statement-breakpoint
CREATE TABLE `memberships` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`user_id` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_memberships_workspace_user` ON `memberships` (`workspace_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `idx_memberships_user` ON `memberships` (`user_id`);--> statement-breakpoint
CREATE TABLE `opportunities` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`theme_id` text NOT NULL,
	`title` text NOT NULL,
	`status` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_opportunities_workspace_status` ON `opportunities` (`workspace_id`,`status`);--> statement-breakpoint
CREATE TABLE `prd_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`prd_id` text NOT NULL,
	`version` integer NOT NULL,
	`parent_version_id` text,
	`content_json` text NOT NULL,
	`citations_json` text NOT NULL,
	`evidence_snapshot_json` text NOT NULL,
	`generator_config_json` text NOT NULL,
	`change_summary` text,
	`created_by` text NOT NULL,
	`approved_by` text,
	`approved_at` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_prd_versions_prd_version` ON `prd_versions` (`prd_id`,`version`);--> statement-breakpoint
CREATE INDEX `idx_prd_versions_prd_created` ON `prd_versions` (`prd_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `prds` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`opportunity_id` text NOT NULL,
	`title` text NOT NULL,
	`status` text NOT NULL,
	`current_version` integer DEFAULT 1 NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_prds_workspace_status` ON `prds` (`workspace_id`,`status`);--> statement-breakpoint
CREATE TABLE `rice_assessments` (
	`id` text PRIMARY KEY NOT NULL,
	`opportunity_id` text NOT NULL,
	`reach` real NOT NULL,
	`impact` real NOT NULL,
	`confidence` real NOT NULL,
	`effort` real NOT NULL,
	`score` real NOT NULL,
	`horizon` text NOT NULL,
	`effort_unit` text NOT NULL,
	`rationale` text,
	`version` integer NOT NULL,
	`confirmed_by` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_rice_opportunity_version` ON `rice_assessments` (`opportunity_id`,`version`);--> statement-breakpoint
CREATE TABLE `signals` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`source_id` text NOT NULL,
	`ingestion_run_id` text NOT NULL,
	`external_id` text NOT NULL,
	`source_category` text NOT NULL,
	`title` text,
	`body` text NOT NULL,
	`occurred_at` text,
	`account_hash` text,
	`segment` text,
	`product_area` text,
	`content_hash` text NOT NULL,
	`duplicate_of_id` text,
	`theme_id` text,
	`theme_confidence` real,
	`status` text NOT NULL,
	`raw_object_key` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_signals_source_external` ON `signals` (`source_id`,`external_id`);--> statement-breakpoint
CREATE INDEX `idx_signals_workspace_theme` ON `signals` (`workspace_id`,`theme_id`);--> statement-breakpoint
CREATE INDEX `idx_signals_workspace_hash` ON `signals` (`workspace_id`,`content_hash`);--> statement-breakpoint
CREATE INDEX `idx_signals_run_status` ON `signals` (`ingestion_run_id`,`status`);--> statement-breakpoint
CREATE TABLE `sources` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`input_kind` text NOT NULL,
	`status` text NOT NULL,
	`record_count` integer DEFAULT 0 NOT NULL,
	`last_synced_at` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_sources_workspace_status` ON `sources` (`workspace_id`,`status`);--> statement-breakpoint
CREATE TABLE `themes` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`name` text NOT NULL,
	`summary` text NOT NULL,
	`status` text NOT NULL,
	`confidence` real NOT NULL,
	`signal_count` integer DEFAULT 0 NOT NULL,
	`source_count` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_themes_workspace_status` ON `themes` (`workspace_id`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_themes_workspace_name` ON `themes` (`workspace_id`,`name`);--> statement-breakpoint
CREATE TABLE `workspaces` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL
);
