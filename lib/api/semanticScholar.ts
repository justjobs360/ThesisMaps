import axios from 'axios';
import { normaliseSemanticScholar } from '@/lib/normalise';
import type { Paper } from '@/types/paper';

const BASE = 'https://api.semanticscholar.org/graph/v1';
const FIELDS = 'paperId,title,abstract,authors,year,citationCount,referenceCount,isOpenAccess,fieldsOfStudy,externalIds,url';

function headers() {
  const key = process.env.SEMANTIC_SCHOLAR_API_KEY;
  return key ? { 'x-api-key': key } : {};
}

export async function searchSemanticScholar(query: string, limit = 20): Promise<Paper[]> {
  const { data } = await axios.get(`${BASE}/paper/search`, {
    headers: headers(),
    params: { query, limit, fields: FIELDS },
    timeout: 10_000,
  });

  return (data.data as Record<string, unknown>[]).map(normaliseSemanticScholar);
}

export async function getPaperById(paperId: string): Promise<Paper | null> {
  try {
    const { data } = await axios.get(`${BASE}/paper/${paperId}`, {
      headers: headers(),
      params: { fields: FIELDS },
      timeout: 10_000,
    });
    return normaliseSemanticScholar(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function getPaperCitations(paperId: string, limit = 50): Promise<Paper[]> {
  const { data } = await axios.get(`${BASE}/paper/${paperId}/citations`, {
    headers: headers(),
    params: { fields: FIELDS, limit },
    timeout: 10_000,
  });

  return (data.data as { citingPaper: Record<string, unknown> }[]).map((d) =>
    normaliseSemanticScholar(d.citingPaper)
  );
}

const RECS_BASE = 'https://api.semanticscholar.org/recommendations/v1';

/**
 * Semantic Scholar's own "papers like this one" model (SPECTER embeddings over
 * its whole corpus). The default pool favours recent work, which is what the
 * "better or newer" suggestions want. `paperId` takes S2 ids or `DOI:` / `ARXIV:`.
 */
export async function getRecommendationsForPaper(paperId: string, limit = 20): Promise<Paper[]> {
  const data = await getWithRetry<{ recommendedPapers?: Record<string, unknown>[] }>(
    `${RECS_BASE}/papers/forpaper/${encodeURIComponent(paperId)}`,
    { fields: FIELDS, limit }
  );
  return (data.recommendedPapers ?? []).map(normaliseSemanticScholar);
}

/**
 * GET that retries once on a 429 (keyless Semantic Scholar rate-limits freely).
 * Anything else, including a second 429, is thrown for the caller to deal with.
 */
async function getWithRetry<T>(url: string, params: Record<string, unknown>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const { data } = await axios.get<T>(url, { headers: headers(), params, timeout: 10_000 });
      return data;
    } catch (err) {
      if (attempt === 0 && axios.isAxiosError(err) && err.response?.status === 429) {
        await new Promise((r) => setTimeout(r, 1200));
        continue;
      }
      throw err;
    }
  }
}

const isNotFound = (err: unknown) => axios.isAxiosError(err) && err.response?.status === 404;

/**
 * Like getPaperById, but only a genuine "Semantic Scholar doesn't have it" (404)
 * returns null. Rate limits, timeouts and outages throw, so callers can tell
 * "unknown paper" from "couldn't check".
 */
export async function lookupPaper(paperId: string): Promise<Paper | null> {
  try {
    const data = await getWithRetry<Record<string, unknown>>(`${BASE}/paper/${encodeURIComponent(paperId)}`, { fields: FIELDS });
    return normaliseSemanticScholar(data);
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

/** Best title match in Semantic Scholar, for saved papers with no DOI or arXiv id. Null only when there is no match; other failures throw. */
export async function matchPaperByTitle(title: string): Promise<Paper | null> {
  try {
    const data = await getWithRetry<{ data?: Record<string, unknown>[] }>(`${BASE}/paper/search/match`, { query: title, fields: FIELDS });
    const first = data.data?.[0];
    return first ? normaliseSemanticScholar(first) : null;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

/**
 * References of a paper, for callers that must tell "no references" from "couldn't
 * check". A 404 (S2 doesn't know the paper) is an honest empty list; a 429 that
 * survives the one retry, timeouts and 5xx throw.
 */
export async function getReferencesStrict(paperId: string, limit = 50): Promise<Paper[]> {
  try {
    const data = await getWithRetry<{ data?: { citedPaper?: Record<string, unknown> | null }[] }>(
      `${BASE}/paper/${encodeURIComponent(paperId)}/references`,
      { fields: FIELDS, limit }
    );
    // S2 returns citedPaper with a null paperId for references it couldn't resolve.
    return (data.data ?? []).flatMap((d) => (d.citedPaper ? [normaliseSemanticScholar(d.citedPaper)] : []));
  } catch (err) {
    if (isNotFound(err)) return [];
    throw err;
  }
}

export async function getPaperReferences(paperId: string, limit = 50): Promise<Paper[]> {
  const { data } = await axios.get(`${BASE}/paper/${paperId}/references`, {
    headers: headers(),
    params: { fields: FIELDS, limit },
    timeout: 10_000,
  });

  return (data.data as { citedPaper: Record<string, unknown> }[]).map((d) =>
    normaliseSemanticScholar(d.citedPaper)
  );
}
