import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/admin-guard';
import { ensureUser } from '@/lib/repository/users';
import { getProject } from '@/lib/repository/projects';
import { listSavedPapers } from '@/lib/repository/savedPapers';
import { explain, identityKeys, recommendFor, type RecommendationResult } from '@/lib/recommendations';
import { redis, cacheKey, CACHE_TTL } from '@/lib/redis';
import { handleRouteError } from '@/lib/route-helpers';

const bodySchema = z.object({
  projectId: z.string().uuid(),
  /** The saved paper's row id (papers.id), as used for graph node ids. */
  paperId: z.string().uuid(),
});

const SHOW = 8;

// Several upstream calls run in sequence (anchor lookup, recommendations, embeddings,
// the optional "why" lines). 60s is the ceiling Vercel's Pro plan allows by default;
// on the Hobby plan this is capped at 10s by the platform, where the lookups alone
// can run out of time, so the caching below matters.
export const maxDuration = 60;

// POST /api/papers/recommend — "better or newer work" for one paper in the
// project's library: unsaved papers that build on it or sit close to it, ranked
// against the paper and the thesis. See lib/recommendations.ts.
export async function POST(request: Request) {
  try {
    const decoded = await requireUser(request);
    await ensureUser(decoded);
    const body = bodySchema.parse(await request.json());

    const project = await getProject(body.projectId, decoded.uid);
    if (!project) throw new Error('Forbidden: project not found for user');

    const library = await listSavedPapers(decoded.uid, body.projectId);
    const anchor = library.find((s) => s.paper.id === body.paperId)?.paper;
    if (!anchor) return NextResponse.json({ error: 'That paper isn’t in this project’s library.' }, { status: 404 });

    // The library is re-applied on every read (below), so the cached list stays
    // right after the researcher saves or removes papers.
    const exclude = new Set(library.flatMap((s) => identityKeys(s.paper)));

    const ck = cacheKey('recommend', 'v1', decoded.uid, body.projectId, body.paperId);
    let result: RecommendationResult | null = null;
    try {
      result = await redis.get<RecommendationResult>(ck);
    } catch {
      // Cache unavailable — compute.
    }

    if (!result) {
      try {
        result = await recommendFor(anchor, { title: project.title, field: project.field ?? '' }, exclude);
      } catch (err) {
        // Semantic Scholar rate-limited or down: say so, rather than a vague 500
        // or (worse) an empty list that reads as "nothing to suggest".
        console.warn('[papers/recommend] Semantic Scholar failed:', err instanceof Error ? err.message : err);
        return NextResponse.json(
          { error: 'Semantic Scholar is busy right now. Try again in a minute.' },
          { status: 503 }
        );
      }
      // Wording the "why" lines is a nicety: don't let it hold the list hostage.
      await Promise.race([explain(anchor, project.title, result.items), new Promise((r) => setTimeout(r, 12_000))]);
      if (result.items.length > 0) {
        try {
          await redis.set(ck, result, { ex: CACHE_TTL.citations });
        } catch {
          // Ignore cache write failures.
        }
      }
    }

    const items = result.items.filter((r) => !identityKeys(r.paper).some((k) => exclude.has(k))).slice(0, SHOW);
    return NextResponse.json({ items, semantic: result.semantic, unresolved: result.unresolved });
  } catch (err) {
    return handleRouteError(err, 'papers/recommend/POST');
  }
}
