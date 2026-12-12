import {
  getPaperCitations,
  getRecommendationsForPaper,
  lookupPaper,
  matchPaperByTitle,
} from '@/lib/api/semanticScholar';
import { chatJSON, embed, hasOpenAI } from '@/lib/openai';
import type { Paper } from '@/types/paper';

/**
 * "Better or newer work" for one paper in a library: papers the researcher has
 * not saved that either build on it or sit close to it, ranked by how well they
 * fit the paper and the thesis.
 *
 * Candidates come from two Semantic Scholar sources:
 *   - recommendations/v1 forpaper: S2's own similarity model, biased to recent work
 *   - /citations: papers that cite this one, i.e. literally build on it
 * Ranking uses OpenAI embeddings when a key is configured (cosine to the paper
 * and to the thesis title), and a citation/recency/source heuristic otherwise.
 * Every external step is best-effort; the worst case is an empty list.
 */

export type RecommendationReason = 'builds_on' | 'close' | 'newer' | 'more_cited' | 'thesis_fit' | 'open_access';

export type Recommendation = {
  paper: Paper;
  reasons: RecommendationReason[];
  /** 0..1, how close in meaning to the anchor paper (embeddings only). */
  similarity: number | null;
  /** One plain sentence on why it's worth a look (OpenAI only). */
  why: string | null;
  score: number;
};

export type RecommendationResult = {
  items: Recommendation[];
  /** Whether ranking used embeddings (false = heuristic). */
  semantic: boolean;
  /** Semantic Scholar couldn't place the paper, so there was nothing to go on. */
  unresolved: boolean;
};

type Candidate = { paper: Paper; fromRecs: boolean; citesAnchor: boolean };

const MAX_CITING = 25;
const KEEP = 20;

export const normTitle = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const normDoi = (d?: string) => (d ? d.trim().toLowerCase() : '');

/** Keys a paper can be recognised by across sources: DOI, arXiv id, normalised title. */
export function identityKeys(p: Pick<Paper, 'doi' | 'arxivId' | 'title'>): string[] {
  const keys: string[] = [];
  if (normDoi(p.doi)) keys.push(`doi:${normDoi(p.doi)}`);
  if (p.arxivId?.trim()) keys.push(`arxiv:${p.arxivId.trim().toLowerCase()}`);
  if (p.title) keys.push(`title:${normTitle(p.title)}`);
  return keys;
}

/**
 * Finds the saved paper in Semantic Scholar. Returns null only when it genuinely
 * isn't there; a rate limit or outage throws, so the UI can say "couldn't check"
 * instead of wrongly claiming the paper is unknown.
 */
async function resolveAnchor(paper: Paper): Promise<Paper | null> {
  if (normDoi(paper.doi)) {
    const found = await lookupPaper(`DOI:${paper.doi!.trim()}`);
    if (found?.id) return found;
  }
  if (paper.arxivId?.trim()) {
    const found = await lookupPaper(`ARXIV:${paper.arxivId.trim()}`);
    if (found?.id) return found;
  }
  const match = await matchPaperByTitle(paper.title);
  // search/match always returns its best guess; only trust it if the titles agree.
  return match && normTitle(match.title) === normTitle(paper.title) ? match : null;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

const paperText = (p: Pick<Paper, 'title' | 'abstract'>) =>
  p.abstract ? `${p.title}\n\n${p.abstract.slice(0, 1200)}` : p.title;

/**
 * Builds the ranked list for `paper`. `exclude` holds identityKeys of everything
 * already in the library, which never comes back as a suggestion.
 */
export async function recommendFor(
  paper: Paper,
  thesis: { title: string; field: string },
  exclude: ReadonlySet<string>
): Promise<RecommendationResult> {
  const anchor = await resolveAnchor(paper);
  if (!anchor) return { items: [], semantic: false, unresolved: true };

  const [recs, citing] = await Promise.allSettled([
    getRecommendationsForPaper(anchor.id, 20),
    getPaperCitations(anchor.id, 100),
  ]);

  // Both sources failing (rate limit, outage) must not read as "nothing to suggest".
  if (recs.status === 'rejected' && citing.status === 'rejected') {
    throw new Error(`Semantic Scholar unavailable: ${recs.reason instanceof Error ? recs.reason.message : 'request failed'}`);
  }

  const pool = new Map<string, Candidate>();
  const skip = (p: Paper) =>
    !p.id || !p.title || p.id === anchor.id || identityKeys(p).some((k) => exclude.has(k));

  if (recs.status === 'fulfilled') {
    for (const p of recs.value) if (!skip(p)) pool.set(p.id, { paper: p, fromRecs: true, citesAnchor: false });
  }
  if (citing.status === 'fulfilled') {
    // The most-cited of the papers that cite this one: the work that took it furthest.
    const top = citing.value.filter((p) => !skip(p)).sort((a, b) => b.citationCount - a.citationCount).slice(0, MAX_CITING);
    for (const p of top) {
      const seen = pool.get(p.id);
      if (seen) seen.citesAnchor = true;
      else pool.set(p.id, { paper: p, fromRecs: false, citesAnchor: true });
    }
  }

  const candidates = [...pool.values()];
  if (candidates.length === 0) return { items: [], semantic: false, unresolved: false };

  // Similarity to the paper and to the thesis, in one embeddings call.
  let simPaper: number[] | null = null;
  let simThesis: number[] | null = null;
  if (hasOpenAI()) {
    try {
      const thesisText = [thesis.title, thesis.field].filter(Boolean).join(' — ');
      const vectors = await embed([paperText(paper), thesisText || paper.title, ...candidates.map((c) => paperText(c.paper))]);
      const [vp, vt, ...vc] = vectors;
      if (vp && vt && vc.length === candidates.length) {
        simPaper = vc.map((v) => cosine(vp, v));
        simThesis = vc.map((v) => cosine(vt, v));
      }
    } catch (err) {
      console.warn('[recommendations] embedding failed, using heuristic:', err instanceof Error ? err.message : err);
    }
  }

  const semantic = simPaper !== null;
  const maxCites = Math.max(1, ...candidates.map((c) => c.paper.citationCount));
  const thisYear = new Date().getFullYear();
  const thesisRank = simThesis ? [...simThesis].sort((a, b) => b - a) : null;
  const thesisCut = thesisRank ? thesisRank[Math.floor(thesisRank.length / 4)] ?? 1 : 1;

  const scored: Recommendation[] = candidates.map((c, i) => {
    const p = c.paper;
    const cites = Math.log1p(p.citationCount) / Math.log1p(maxCites);
    const recency = p.year ? Math.max(0, 1 - (thisYear - p.year) / 10) : 0;
    const sp = simPaper?.[i] ?? null;
    const st = simThesis?.[i] ?? null;
    const score = semantic
      ? 0.5 * sp! + 0.25 * st! + 0.12 * cites + 0.08 * recency + (c.citesAnchor ? 0.05 : 0)
      : (c.fromRecs ? 0.35 : 0) + (c.citesAnchor ? 0.25 : 0) + 0.25 * cites + 0.15 * recency;

    const reasons: RecommendationReason[] = [];
    if (c.citesAnchor) reasons.push('builds_on');
    if (sp != null ? sp >= 0.55 : c.fromRecs) reasons.push('close');
    if (st != null && st >= thesisCut && st >= 0.35) reasons.push('thesis_fit');
    if (p.year && paper.year && p.year > paper.year) reasons.push('newer');
    if (p.citationCount > paper.citationCount) reasons.push('more_cited');
    if (p.openAccess) reasons.push('open_access');

    return { paper: p, reasons, similarity: sp, why: null, score };
  });

  const items = scored.sort((a, b) => b.score - a.score).slice(0, KEEP);
  return { items, semantic, unresolved: false };
}

/** Adds a one-sentence "why" to the first `n` items. Silent no-op without OpenAI. */
export async function explain(paper: Paper, thesisTitle: string, items: Recommendation[], n = 6): Promise<void> {
  if (!hasOpenAI() || items.length === 0) return;
  const head = items.slice(0, n);
  try {
    const res = await chatJSON<{ reasons?: { index: number; why: string }[] }>(
      [
        {
          role: 'system',
          content:
            'You help a graduate researcher decide which papers to read next. For each candidate, write ONE sentence (max 22 words) saying concretely what it adds relative to the paper they already have: newer method, larger evaluation, a critique, a survey, an application. No hype, no "this paper". Respond ONLY with a JSON object {"reasons":[{"index":number,"why":string}]}.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            thesis: thesisTitle,
            have: { title: paper.title, year: paper.year, abstract: paper.abstract?.slice(0, 600) },
            candidates: head.map((r, index) => ({
              index,
              title: r.paper.title,
              year: r.paper.year,
              citations: r.paper.citationCount,
              abstract: r.paper.abstract?.slice(0, 500),
              citesTheirPaper: r.reasons.includes('builds_on'),
            })),
          }),
        },
      ],
      { maxTokens: 1200, voice: false }
    );
    for (const r of res.reasons ?? []) {
      const item = head[r.index];
      if (item && typeof r.why === 'string' && r.why.trim()) item.why = r.why.trim();
    }
  } catch (err) {
    console.warn('[recommendations] explain failed:', err instanceof Error ? err.message : err);
  }
}
