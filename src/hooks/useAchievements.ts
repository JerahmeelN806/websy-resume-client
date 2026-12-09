import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import type { Achievement } from "../lib/career";

export const achievementPath = "/api/career/achievements";

export function useAchievements(query: string, category: string, page: number, refresh: number) {
  const [result, setResult] = useState<{ entries: Achievement[]; pages: number }>();
  const [error, setError] = useState("");
  const key = JSON.stringify([query, category, page, refresh]);
  const [settled, setSettled] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const delay = window.setTimeout(() => {
      const params = new URLSearchParams({ search: query.trim(), page: String(page) });
      if (category) params.set("category", category);
      apiRequest<{ entries: Achievement[]; pages: number }>(`${achievementPath}?${params}`, { signal: controller.signal }).then(data => {
        if (controller.signal.aborted) return;
        setResult(data);
        setError("");
      }).catch((problem: unknown) => {
        if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : "Unable to load career entries.");
      }).finally(() => { if (!controller.signal.aborted) setSettled(key); });
    }, query ? 200 : 0);
    return () => { controller.abort(); clearTimeout(delay); };
  }, [query, category, page, key]);
  return { result, error: settled === key ? error : "", loading: settled !== key };
}
