import { getChatGPTUser } from "@/app/chatgpt-auth";
import { sourceCatalog } from "@/lib/catalog";
import { audit, database, requireRole } from "@/lib/persistence";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });
  try {
    const { workspaceId } = await requireRole(user, ["admin"]);
    const input = (await request.json()) as {
      name?: string;
      category?: string;
      endpoint?: string;
      mode?: "rest_pull" | "webhook";
      cadence?: string;
      authMode?: "bearer" | "api_key" | "none";
      secretReference?: string;
    };
    if (!input.name?.trim()) throw new Error("Connector name is required.");
    if (!sourceCatalog.some((source) => source.category === input.category)) throw new Error("Choose a supported source category.");
    if (!input.endpoint) throw new Error("Endpoint URL is required.");
    const endpoint = new URL(input.endpoint);
    const local = new Set(["localhost", "127.0.0.1"]).has(endpoint.hostname);
    if (endpoint.protocol !== "https:" && !(local && endpoint.protocol === "http:")) throw new Error("Connector endpoints must use HTTPS, except local test endpoints.");
    if (!input.mode || !["rest_pull", "webhook"].includes(input.mode)) throw new Error("Choose REST pull or signed webhook mode.");
    if (input.authMode !== "none" && !input.secretReference?.trim()) throw new Error("Provide the runtime secret name; never paste a secret value here.");

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const config = {
      endpoint: endpoint.toString(),
      mode: input.mode,
      authMode: input.authMode ?? "none",
      secretReference: input.secretReference?.trim() || null,
      configuredBy: user.userId,
      configuredAt: now,
    };
    await database().prepare(
      "INSERT INTO sources (id, workspace_id, name, category, input_kind, connector_config_json, sync_cadence, status, record_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(id, workspaceId, input.name.trim(), input.category, "connector", JSON.stringify(config), input.cadence ?? "manual", "disconnected", 0, now).run();
    await audit(workspaceId, user.userId, "connector.configured", "source", id, { name: input.name.trim(), category: input.category, mode: input.mode, endpointOrigin: endpoint.origin, cadence: input.cadence ?? "manual" });
    return Response.json({ id, name: input.name.trim(), status: "disconnected", secretReference: config.secretReference });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Connector could not be configured." }, { status: 400 });
  }
}
