"use client";

import { useCallback, useEffect, useState } from "react";

import type { DashboardData } from "@/lib/types";

export function useDashboardData() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = useCallback(async () => {
    const response = await fetch("/api/dashboard", { cache: "no-store" });
    const body = (await response.json()) as DashboardData & { error?: string };
    if (!response.ok) throw new Error(body.error ?? "Workspace data could not be loaded.");
    return body;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const body = await fetchDashboard();
      setData(body);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Workspace data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [fetchDashboard]);

  useEffect(() => {
    let active = true;
    fetchDashboard()
      .then((body) => {
        if (!active) return;
        setData(body);
        setError(null);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Workspace data could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [fetchDashboard]);

  return { data, error, loading, refresh };
}
