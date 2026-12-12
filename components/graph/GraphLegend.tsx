'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { yearColor } from './nodeColor';
import { lineColorFor } from './shared/lineColors';
import { ACCENT } from './shared/graphTokens';
import type { HeatmapMode, NodeSizeMode } from '@/types/graph';

const SIZE_LABEL: Record<NodeSizeMode, string> = { citations: 'Citations', connections: 'Connections', uniform: 'Uniform' };
const COLOUR_LABEL: Record<HeatmapMode, string> = {
  type: 'Paper type',
  year: 'Year',
  recency: 'Recency',
  citation: 'Citations',
  relevance: 'Relevance',
};

const row = 'flex items-center gap-2 text-[9px] font-sans font-bold uppercase tracking-wider text-black/60';

/**
 * What size, colour and line style currently encode. Top-left of the canvas, as
 * the homepage hint is; collapsible so it never has to sit on top of papers.
 */
export function GraphLegend({
  sizeMode,
  heatmapMode,
  yearRange,
  reserveRight,
  onHeight,
}: {
  sizeMode: NodeSizeMode;
  heatmapMode: HeatmapMode;
  yearRange: { min: number; max: number };
  /** Space to keep clear on the right (controls column, plus the panel when open); the row wraps instead of running under it. */
  reserveRight: number;
  /** Reports the legend's height (it grows when it wraps), so the camera can leave room. */
  onHeight?: (h: number) => void;
}) {
  const [open, setOpen] = useState(true);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !onHeight) return;
    const ro = new ResizeObserver(() => onHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [onHeight]);
  const ramp = [0, 0.25, 0.5, 0.75, 1].map((t) => yearColor(yearRange.min + t * (yearRange.max - yearRange.min), yearRange));
  const lineRamp = [yearRange.min, yearRange.max].map((y) => lineColorFor(y, yearRange));

  return (
    // One compact row (the homepage's hint position), so papers never sit under it.
    <div
      ref={ref}
      data-tour="graph-legend"
      className="absolute top-3 left-4 z-10 hidden sm:flex items-center gap-x-5 gap-y-1 flex-wrap bg-white border-2 border-black px-3 py-1.5"
      style={{ maxWidth: `calc(100% - ${16 + reserveRight}px)` }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-[9px] font-sans font-black uppercase tracking-[0.2em] text-black hover:text-accent"
      >
        Legend
        {open ? <ChevronUp size={12} strokeWidth={3} /> : <ChevronDown size={12} strokeWidth={3} />}
      </button>
      {open ? (
        <>
          <div className={row}>
            <span className="flex items-end gap-1" aria-hidden>
              {[9, 14, 20].map((s) => (
                <span key={s} className="rounded-full border-2 border-black bg-white" style={{ width: s, height: s }} />
              ))}
            </span>
            Size: {SIZE_LABEL[sizeMode]}
          </div>
          <div className={row}>
            Colour: {COLOUR_LABEL[heatmapMode]}
            {heatmapMode === 'year' ? (
              <>
                <span>{yearRange.min}</span>
                <span className="h-2.5 w-20 border-2 border-black" style={{ background: `linear-gradient(to right, ${ramp.join(', ')})` }} aria-hidden />
                <span>{yearRange.max}</span>
              </>
            ) : null}
          </div>
          <div className={row}>
            <span className="inline-block w-6 h-[3px]" style={{ background: `linear-gradient(to right, ${lineRamp.join(', ')})` }} aria-hidden />
            Cites (flows to citer)
          </div>
          <div className={row}>
            <span className="inline-block w-6" style={{ borderTop: `2px dashed ${ACCENT}` }} aria-hidden /> Close in meaning
          </div>
          <div className={row}>
            <span className="inline-block w-6" style={{ borderTop: '2px dotted #000' }} aria-hidden /> Shared authors
          </div>
        </>
      ) : null}
    </div>
  );
}
