'use client';

import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { PaperStory } from './shared/PaperStory';
import type { Relations } from './shared/relations';

/** What the strip says about the paper in focus (hovered, else pinned). */
export type StoryFocus = {
  id: string;
  label: string;
  title: string;
  citations: number;
  authors: string[];
  year: number;
  relations: Relations;
  pinned: boolean;
};

/** The library at a glance, shown when nothing is in focus. */
export type LibrarySummary = {
  papers: number;
  years: { min: number; max: number } | null;
  /** The paper the most others build on, if any citation links exist. */
  anchor: { label: string; builtOnBy: number } | null;
};

function summaryLine(s: LibrarySummary): string {
  const parts = [`${s.papers} paper${s.papers === 1 ? '' : 's'}`];
  if (s.years) parts.push(s.years.min === s.years.max ? `${s.years.min}` : `${s.years.min}–${s.years.max}`);
  if (s.anchor) parts.push(`${s.anchor.label} is built on by ${s.anchor.builtOnBy}`);
  return parts.join(' · ');
}

/**
 * The insight strip under the axis: the homepage's story sentence for whichever
 * paper is hovered or pinned, held to two lines. Names in it are live (hover to
 * light that link, click to pin that paper). Fixed height, so hovering never
 * resizes the canvas above it.
 */
export function InsightStrip({
  focus,
  summary,
  labelOf,
  onPeek,
  onPick,
  collapsed,
  onToggle,
  partial,
  onRetry,
  onEnter,
  onLeave,
}: {
  focus: StoryFocus | null;
  summary: LibrarySummary;
  labelOf: (id: string) => string;
  onPeek: (ids: ReadonlySet<string> | null) => void;
  onPick: (id: string) => void;
  collapsed: boolean;
  onToggle: () => void;
  /** Some citation lookups failed, so links may be missing. */
  partial: boolean;
  onRetry?: () => void;
  onEnter: () => void;
  onLeave: () => void;
}) {
  const note = partial ? (
    <p className="shrink-0 text-[10px] font-sans font-bold text-black/45">
      Some links couldn&apos;t be loaded yet
      {onRetry ? (
        <>
          {' · '}
          <button
            type="button"
            onClick={onRetry}
            className="underline decoration-accent decoration-2 underline-offset-2 text-black hover:bg-black hover:text-white hover:no-underline px-0.5"
          >
            Retry
          </button>
        </>
      ) : null}
    </p>
  ) : null;

  return (
    <div
      data-tour="graph-story"
      className={`relative z-20 shrink-0 bg-white border-t-2 border-black flex gap-4 px-5 ${collapsed ? 'h-9 items-center' : 'h-[84px] pt-2.5 items-start'}`}
      aria-live="polite"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show paper story' : 'Hide paper story'}
        className="shrink-0 inline-flex items-center gap-1 text-[10px] font-sans font-black uppercase tracking-[0.2em] text-black hover:text-accent"
      >
        Story {collapsed ? <ChevronUp size={12} strokeWidth={3} /> : <ChevronDown size={12} strokeWidth={3} />}
      </button>

      {collapsed ? (
        <div className="flex-1" />
      ) : (
        <div className="min-w-0 flex-1 overflow-hidden">
          {focus ? (
            <PaperStory
              key={focus.id}
              compact
              label={focus.label}
              title={focus.title}
              citations={focus.citations}
              authors={focus.authors}
              year={focus.year}
              relations={focus.relations}
              labelOf={labelOf}
              onPeek={onPeek}
              onPick={onPick}
              pinned={focus.pinned}
            />
          ) : (
            <div className="tm-fade-up">
              <p className="font-serif text-[15px] leading-[1.3] tracking-tight text-black">{summaryLine(summary)}</p>
              <p className="mt-1 text-[10px] font-sans font-black uppercase tracking-[0.2em] text-black/40">
                Hover a paper to read its story · click to pin
              </p>
            </div>
          )}
        </div>
      )}
      {note}
    </div>
  );
}
