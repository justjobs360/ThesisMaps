'use client';

import React, { useState } from 'react';
import { ArrowUpRight, Check, Plus } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { compactCount } from './shared/labels';
import type { Paper } from '@/types/paper';

/**
 * "Better or newer work" in the graph's paper panel: unsaved papers that build on
 * the selected one or sit close to it (POST /api/papers/recommend), each with the
 * reasons it surfaced and a one-tap Add to library.
 */

type Reason = 'builds_on' | 'close' | 'newer' | 'more_cited' | 'thesis_fit' | 'open_access';

type Item = { paper: Paper; reasons: Reason[]; similarity: number | null; why: string | null };

type Response = { items: Item[]; semantic: boolean; unresolved: boolean };

const REASON_LABEL: Record<Reason, string> = {
  builds_on: 'Builds on this',
  close: 'Close in meaning',
  thesis_fit: 'Fits your thesis',
  newer: 'Newer',
  more_cited: 'More cited',
  open_access: 'Open access',
};

/** Most telling first; only the top three show. */
const REASON_ORDER: Reason[] = ['builds_on', 'thesis_fit', 'close', 'newer', 'more_cited', 'open_access'];

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'done'; data: Response };

export function BetterWork({
  projectId,
  paperId,
  onSaved,
}: {
  projectId: string;
  paperId: string;
  /** Called after a suggestion is added, so the graph can pick it up. */
  onSaved?: () => void;
}) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [saving, setSaving] = useState<string | null>(null);
  const [added, setAdded] = useState<ReadonlySet<string>>(new Set());
  const [saveError, setSaveError] = useState<string | null>(null);

  async function load() {
    setState({ kind: 'loading' });
    try {
      const data = await apiClient.post<Response>('/api/papers/recommend', { projectId, paperId });
      setState({ kind: 'done', data });
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : 'Couldn’t load suggestions.' });
    }
  }

  async function add(paper: Paper) {
    setSaving(paper.id);
    setSaveError(null);
    try {
      await apiClient.post('/api/papers/save', { projectId, paper });
      setAdded((prev) => new Set(prev).add(paper.id));
      onSaved?.();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Couldn’t add that paper.');
    } finally {
      setSaving(null);
    }
  }

  return (
    <section aria-label="Better or newer work" className="mt-5 border-t-2 border-black pt-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[10px] font-sans font-black uppercase tracking-[0.2em] text-black">Better or newer work</h3>
        {state.kind === 'done' && state.data.items.length > 0 ? (
          <span className="text-[10px] font-sans font-bold text-black/40">
            {state.data.semantic ? 'Ranked by meaning' : 'Ranked by citations'}
          </span>
        ) : null}
      </div>

      {state.kind === 'idle' ? (
        <>
          <p className="mt-1.5 text-[11px] font-sans text-black/55 leading-snug">
            Papers you haven&apos;t saved that build on this one or cover the same ground, checked against your thesis.
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 w-full h-10 border-2 border-black bg-white text-black font-sans font-black text-[10px] uppercase tracking-widest hover:bg-black hover:text-white transition-colors"
          >
            Find better or newer work
          </button>
        </>
      ) : null}

      {state.kind === 'loading' ? (
        <div className="mt-3 space-y-2" aria-live="polite" aria-busy="true">
          <p className="text-[11px] font-sans text-black/50">Checking Semantic Scholar…</p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 bg-black/[0.05] animate-pulse" />
          ))}
        </div>
      ) : null}

      {state.kind === 'error' ? (
        <div className="mt-3">
          <p role="alert" className="text-[11px] font-sans text-black/70 leading-snug">
            {state.message}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-2 text-[10px] font-sans font-black uppercase tracking-widest text-accent hover:underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      ) : null}

      {state.kind === 'done' ? (
        state.data.items.length === 0 ? (
          <p className="mt-2 text-[11px] font-sans text-black/55 leading-snug">
            {state.data.unresolved
              ? 'Semantic Scholar doesn’t list this paper, so there’s nothing to compare it with. Papers with a DOI or arXiv id work best.'
              : 'Nothing new to suggest: the strongest related papers are already in your library.'}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {state.data.items.map((item) => {
              const p = item.paper;
              const isAdded = added.has(p.id);
              const reasons = REASON_ORDER.filter((r) => item.reasons.includes(r)).slice(0, 3);
              return (
                <li key={p.id} className="border-2 border-black p-2.5">
                  <a
                    href={p.url || `https://www.semanticscholar.org/paper/${p.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start gap-1 font-serif text-[14px] leading-snug text-black hover:text-accent"
                  >
                    <span className="line-clamp-2">{p.title}</span>
                    <ArrowUpRight size={12} className="mt-1 shrink-0 opacity-40 group-hover:opacity-100" aria-hidden />
                  </a>
                  <p className="mt-1 text-[10px] font-sans text-black/50">
                    {p.authors[0]?.name ?? 'Unknown'}
                    {p.authors.length > 1 ? ' et al.' : ''} · {p.year || '—'} · {compactCount(p.citationCount)} citations
                  </p>
                  {reasons.length ? (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {reasons.map((r) => (
                        <span
                          key={r}
                          className={`px-1.5 py-0.5 text-[8.5px] font-sans font-black uppercase tracking-widest ${
                            r === 'builds_on' || r === 'thesis_fit' ? 'bg-accent text-white' : 'bg-black/[0.07] text-black'
                          }`}
                        >
                          {REASON_LABEL[r]}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {item.why ? <p className="mt-1.5 text-[11px] font-sans text-black/70 leading-snug">{item.why}</p> : null}
                  <button
                    type="button"
                    onClick={() => void add(p)}
                    disabled={isAdded || saving !== null}
                    className={`mt-2 h-8 px-3 inline-flex items-center gap-1.5 text-[9px] font-sans font-black uppercase tracking-widest transition-colors disabled:cursor-default ${
                      isAdded ? 'bg-accent text-white' : 'bg-black text-white hover:bg-accent disabled:opacity-50'
                    }`}
                  >
                    {isAdded ? <Check size={12} strokeWidth={3} /> : <Plus size={12} strokeWidth={3} />}
                    {isAdded ? 'Added to library' : saving === p.id ? 'Adding…' : 'Add to library'}
                  </button>
                </li>
              );
            })}
          </ul>
        )
      ) : null}

      {saveError ? (
        <p role="alert" className="mt-2 text-[11px] font-sans text-danger">
          {saveError}
        </p>
      ) : null}
    </section>
  );
}
