import { env } from "cloudflare:workers";

import type { ChatGPTUser } from "@/app/chatgpt-auth";
import { sourceCatalog, themeCatalog, WORKSPACE_ID } from "@/lib/catalog";

export function database() {
  if (!env.DB) throw new Error("SignalFlow database is unavailable.");
  return env.DB;
}

export function bucket() {
  if (!env.BUCKET) throw new Error("SignalFlow file storage is unavailable.");
  return env.BUCKET;
}

export async function ensureWorkspace(user: ChatGPTUser) {
  const db = database();
  const now = new Date().toISOString();
  const statements = [
    db.prepare("INSERT OR IGNORE INTO workspaces (id, name, created_at) VALUES (?, ?, ?)").bind(
      WORKSPACE_ID,
      "SignalFlow Internal",
      now,
    ),
    db.prepare(
      "INSERT OR IGNORE INTO memberships (id, workspace_id, user_id, email, role, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(`membership-${user.userId}`, WORKSPACE_ID, user.userId, user.email, "admin", now),
    ...sourceCatalog.map((source) =>
      db.prepare(
        "INSERT OR IGNORE INTO sources (id, workspace_id, name, category, input_kind, status, record_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(source.id, WORKSPACE_ID, source.name, source.category, "upload", "ready", 0, now),
    ),
    ...themeCatalog.map((theme) =>
      db.prepare(
        "INSERT OR IGNORE INTO themes (id, workspace_id, name, summary, status, confidence, signal_count, source_count, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(theme.id, WORKSPACE_ID, theme.name, theme.summary, "candidate", 0, 0, 0, 1, now, now),
    ),
  ];
  await db.batch(statements);
  return WORKSPACE_ID;
}

export async function requireRole(user: ChatGPTUser, roles: string[]) {
  const workspaceId = await ensureWorkspace(user);
  const membership = await database()
    .prepare("SELECT role FROM memberships WHERE workspace_id = ? AND user_id = ?")
    .bind(workspaceId, user.userId)
    .first<{ role: string }>();
  if (!membership || !roles.includes(membership.role)) {
    throw new Error("You do not have permission to perform this action.");
  }
  return { workspaceId, role: membership.role };
}

export async function audit(
  workspaceId: string,
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  details: Record<string, unknown> = {},
) {
  await database()
    .prepare(
      "INSERT INTO audit_events (id, workspace_id, actor_id, action, entity_type, entity_id, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(
      crypto.randomUUID(),
      workspaceId,
      actorId,
      action,
      entityType,
      entityId,
      JSON.stringify(details),
      new Date().toISOString(),
    )
    .run();
}

export async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
