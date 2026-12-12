'use client';

import React, { useMemo } from 'react';
import { useViewport, type Node } from 'reactflow';
import type { PaperNodeData } from './PaperNode';
import type { YearScale } from './useForceLayout';
import { HoverCard } from './shared/HoverCard';
import { YearAxis, pickLabelStep } from './shared/YearAxis';
import { estimateLabelWidth, pickLabels, placeLabels, type LabelItem, type LabelSpot } from './shared/labelLayout';
import { EASE, INK, LABEL_PX, OPACITY } from './shared/graphTokens';

/**
 * Overlays that follow pan and zoom. Each reads the viewport itself, so a pan
 * re-renders only these small trees and not the whole graph (and its panel).
 * Projection everywhere: screenX = flowX * zoom + viewport.x.
 */

/** Above this many papers every label stops being affordable; thin to the best that fit. */
const ALL_LABELS_MAX = 40;
const THINNED_LABELS_MAX = 30;

/**
 * One pointer-events-none SVG holding every "Surname Year" label, in screen
 * pixels: constant size at any zoom, and placed (beside, above or below a circle)
 * against the other labels and circles as they appear on screen.
 */
export function LabelLayer({ nodes }: { nodes: Node<PaperNodeData>[] }) {
  const { x: vx, y: vy, zoom } = useViewport();

  // Placement is translation-invariant, so it is computed against zoomed
  // coordinates alone and the pan is applied as a group transform: panning never
  // re-runs it.
  const spots = useMemo(() => {
    const items: LabelItem[] = nodes.map((n) => ({
      id: n.id,
      x: n.position.x * zoom,
      y: n.position.y * zoom,
      r: n.data.radius * zoom,
      priority: (n.data.paper.citationCount || 0) + (n.data.type === 'seed' ? 1e9 : 0),
      w: estimateLabelWidth(n.data.label, LABEL_PX),
      h: LABEL_PX + 6,
    }));
    if (items.length <= ALL_LABELS_MAX) return placeLabels(items);

    // Dense: the focused paper and what it reaches always speak, then the most
    // cited that still clear each other.
    const pinned = new Set(nodes.filter((n) => n.data.focused || n.data.highlighted || n.data.type === 'seed').map((n) => n.id));
    const shown = pickLabels(items, { pinned, max: THINNED_LABELS_MAX, gap: 5 });
    const out = new Map<string, LabelSpot>();
    for (const it of items) {
      if (shown.has(it.id)) out.set(it.id, { side: 'below', x: it.x, y: it.y + it.r + 5, anchor: 'middle' });
    }
    return out;
  }, [nodes, zoom]);

  return (
    <svg aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 4 }}>
      <g transform={`translate(${vx} ${vy})`}>
        {nodes.map((n) => {
          const spot = spots.get(n.id);
          if (!spot) return null;
          const isFocus = n.data.focused;
          const label = n.data.label;
          const lw = estimateLabelWidth(label, LABEL_PX);
          return (
            <g
              key={n.id}
              style={{ opacity: n.data.dimmed ? OPACITY.nodeDim : 1, transition: `opacity 400ms ${EASE}` }}
            >
              {isFocus ? (
                <rect
                  x={spot.anchor === 'middle' ? spot.x - lw / 2 : spot.anchor === 'start' ? spot.x - 4 : spot.x - lw + 4}
                  y={spot.y - 1}
                  width={lw}
                  height={LABEL_PX + 8}
                  fill={INK}
                />
              ) : null}
              <text
                x={spot.anchor === 'middle' ? spot.x : spot.anchor === 'start' ? spot.x + 3 : spot.x - 3}
                y={spot.y + LABEL_PX + 1}
                textAnchor={spot.anchor}
                fill={isFocus ? '#FFFFFF' : INK}
                stroke={isFocus ? 'none' : '#FFFFFF'}
                strokeWidth={isFocus ? 0 : 4}
                paintOrder="stroke"
                fontSize={LABEL_PX}
                fontWeight={800}
                fontFamily="var(--font-dm-sans), system-ui, sans-serif"
              >
                {label}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

const AXIS_Y = 1;

/**
 * The year axis under the canvas. Same projection as the nodes, so each tick sits
 * directly under its papers through every pan and zoom; ticks thin out as years
 * get closer than a label is wide.
 */
export function AxisStrip({
  yearScale,
  width,
  activeYear,
}: {
  yearScale: YearScale;
  /** Canvas width in px: the rule never runs past the pane. */
  width: number;
  activeYear?: number | null;
}) {
  const { x: vx, zoom } = useViewport();
  const { min, max, slot, xOf, noYearX } = yearScale;
  const px = slot * zoom;
  const step = pickLabelStep(px);

  const ticks = useMemo(
    () => Array.from({ length: max - min + 1 }, (_, i) => ({ year: min + i, x: xOf(min + i) * zoom + vx })),
    [min, max, xOf, zoom, vx]
  );
  const first = ticks[0]!.x;
  const last = ticks[ticks.length - 1]!.x;
  const noYear = noYearX != null ? noYearX * zoom + vx : null;

  return (
    <svg aria-hidden width="100%" height="100%" className="block">
      <YearAxis
        ticks={ticks}
        x0={Math.max(0, first - px / 2)}
        x1={Math.min(width, last + px / 2)}
        y={AXIS_Y}
        activeYear={activeYear}
        labelEvery={step}
      />
      {noYear != null ? (
        <g>
          <line x1={noYear - px / 2} x2={noYear + px / 2} y1={AXIS_Y} y2={AXIS_Y} stroke={INK} strokeWidth={2} strokeDasharray="3 4" />
          <line x1={noYear} x2={noYear} y1={AXIS_Y} y2={AXIS_Y + 6} stroke={INK} strokeWidth={2} />
          <text
            x={noYear}
            y={AXIS_Y + 22}
            textAnchor="middle"
            fontSize={10}
            fontWeight={700}
            letterSpacing="0.1em"
            fill={INK}
            fillOpacity={0.45}
            fontFamily="var(--font-dm-sans), system-ui, sans-serif"
          >
            NO YEAR
          </text>
        </g>
      ) : null}
    </svg>
  );
}

/** The hover card, anchored to its node through the live viewport. */
export function HoverLayer({
  node,
  ...card
}: { node: Node<PaperNodeData> } & Omit<React.ComponentProps<typeof HoverCard>, 'anchor'>) {
  const { x, y, zoom } = useViewport();
  return (
    <HoverCard
      {...card}
      anchor={{ x: node.position.x * zoom + x, y: node.position.y * zoom + y, r: node.data.radius * zoom + 6 }}
    />
  );
}
