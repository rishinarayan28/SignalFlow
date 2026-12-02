"use client";

import { useEffect } from "react";

type RegisteredTool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: boolean; untrustedContentHint: boolean };
  execute(input: unknown): unknown | Promise<unknown>;
};

type ModelContext = {
  registerTool(tool: RegisteredTool, options?: { signal?: AbortSignal }): void | Promise<void>;
};

export function WebMcpTools() {
  useEffect(() => {
    const context = (document as Document & { modelContext?: ModelContext }).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    const register = (tool: RegisteredTool) => {
      try {
        void Promise.resolve(context.registerTool(tool, { signal: lifecycle.signal })).catch(() => undefined);
      } catch {
        // Browsers without a complete WebMCP implementation keep the visible UI unchanged.
      }
    };

    register({
      name: "read_signalflow_workspace_summary",
      title: "Read SignalFlow workspace summary",
      description: "Read current source, signal, theme, opportunity, PRD, and evaluation counts without changing the workspace.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      async execute() {
        const response = await fetch("/api/dashboard", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Workspace summary is unavailable.");
        return {
          signals: data.totals,
          sources: data.sources.length,
          themes: data.themes.map((theme: Record<string, unknown>) => ({ id: theme.id, name: theme.name, status: theme.status, signalCount: theme.signal_count })),
          opportunities: data.opportunities.length,
          prds: data.prds.map((prd: Record<string, unknown>) => ({ id: prd.id, title: prd.title, status: prd.status, version: prd.current_version })),
          latestEvaluation: data.evaluations[0] ?? null,
        };
      },
    });

    register({
      name: "mark_signalflow_theme_reviewed",
      title: "Mark SignalFlow theme reviewed",
      description: "Mark one existing theme as human-reviewed after its evidence has been checked.",
      inputSchema: {
        type: "object",
        properties: { themeId: { type: "string", description: "Exact SignalFlow theme ID." } },
        required: ["themeId"],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, untrustedContentHint: false },
      async execute(input) {
        const themeId = typeof input === "object" && input && "themeId" in input ? String(input.themeId) : "";
        if (!themeId) throw new Error("themeId is required.");
        const response = await fetch(`/api/themes/${encodeURIComponent(themeId)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "mark_reviewed" }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Theme could not be reviewed.");
        window.dispatchEvent(new CustomEvent("signalflow:data-changed"));
        return { id: data.theme.id, name: data.theme.name, status: data.theme.status, version: data.theme.version };
      },
    });

    register({
      name: "generate_signalflow_prd",
      title: "Generate source-linked PRD",
      description: "Create a versioned, source-linked PRD draft from one human-reviewed SignalFlow theme.",
      inputSchema: {
        type: "object",
        properties: { themeId: { type: "string", description: "Exact reviewed SignalFlow theme ID." } },
        required: ["themeId"],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, untrustedContentHint: true },
      async execute(input) {
        const themeId = typeof input === "object" && input && "themeId" in input ? String(input.themeId) : "";
        if (!themeId) throw new Error("themeId is required.");
        const response = await fetch("/api/prds/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ themeId }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "PRD generation failed.");
        window.dispatchEvent(new CustomEvent("signalflow:data-changed"));
        return { prdId: data.prdId, title: data.title, status: data.status, version: data.version };
      },
    });

    return () => lifecycle.abort();
  }, []);

  return null;
}
