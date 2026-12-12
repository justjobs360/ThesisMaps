import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/admin-guard';
import { ensureUser } from '@/lib/repository/users';
import { getProject } from '@/lib/repository/projects';
import { buildProjectGraph } from '@/lib/repository/graph';
import { redis, graphCacheKey, CACHE_TTL } from '@/lib/redis';
import { handleRouteError } from '@/lib/route-helpers';
import type { GraphData } from '@/types/graph';

// Citation lookups against Semantic Scholar are throttled (2 at a time, spaced), so a
// cold build of a big library can take well over the default function timeout.
export const maxDuration = 60;

// A graph missing citation edges (S2 lookups failed) is retried soon, not in 12h.
const PARTIAL_GRAPH_TTL = 300;

// GET /api/graph?projectId=...[&refresh=1] — knowledge graph built from the saved library
export async function GET(request: Request) {
  try {
    const decoded = await requireUser(request);
    await ensureUser(decoded);

    const url = new URL(request.url);
    const parsed = z.string().uuid().safeParse(url.searchParams.get('projectId'));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid projectId' }, { status: 400 });
    const refresh = url.searchParams.get('refresh') === '1';

    const project = await getProject(parsed.data, decoded.uid);
    if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const ck = graphCacheKey(decoded.uid, parsed.data);
    if (!refresh) {
      try {
        const cached = await redis.get<GraphData>(ck);
        if (cached) return NextResponse.json({ ...cached, cached: true });
      } catch {
        // Redis unavailable — proceed without cache
      }
    }

    const graph = await buildProjectGraph(decoded.uid, parsed.data);

    const meta = graph.meta;
    const noEdges = !!meta && Object.values(meta.edgeCounts).every((n) => n === 0);
    // Don't cache an edgeless result of failed lookups at all; cache other partial
    // results briefly; cache complete ones for the usual TTL.
    if (!(meta?.partial && noEdges)) {
      try {
        await redis.set(ck, graph, { ex: meta?.partial ? PARTIAL_GRAPH_TTL : CACHE_TTL.graph });
      } catch {
        // Ignore cache write failures
      }
    }

    return NextResponse.json(graph);
  } catch (err) {
    return handleRouteError(err, 'graph/GET');
  }
}
