'use client';

import { useState, useCallback, useEffect } from 'react';
import type { GraphData, GraphMeta, HeatmapMode } from '@/types/graph';
import { apiClient } from '@/lib/apiClient';

const EMPTY_GRAPH: GraphData = { nodes: [], edges: [] };

export function useGraph(projectId: string) {
  const [graphData, setGraphData] = useState<GraphData>(EMPTY_GRAPH);
  const [meta, setMeta] = useState<GraphMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>('year');
  const [showMinimap, setShowMinimap] = useState(true);

  const fetchGraph = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.get<GraphData>(`/api/graph?projectId=${projectId}`);
      setGraphData({ nodes: data.nodes ?? [], edges: data.edges ?? [] });
      setMeta(data.meta ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load graph');
      setGraphData(EMPTY_GRAPH);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void fetchGraph();
  }, [fetchGraph]);

  /**
   * Re-reads the graph in the background, keeping the current one on screen (and on failure).
   * `force` skips the server cache and rebuilds, which re-attempts the citation lookups.
   */
  const refresh = useCallback(async (opts?: { force?: boolean }) => {
    if (!projectId) return;
    try {
      const data = await apiClient.get<GraphData>(`/api/graph?projectId=${projectId}${opts?.force ? '&refresh=1' : ''}`);
      setGraphData({ nodes: data.nodes ?? [], edges: data.edges ?? [] });
      setMeta(data.meta ?? null);
    } catch {
      // Keep what's shown; the next full load will catch up.
    }
  }, [projectId]);

  return { graphData, meta, loading, error, heatmapMode, setHeatmapMode, showMinimap, setShowMinimap, fetchGraph, refresh };
}
