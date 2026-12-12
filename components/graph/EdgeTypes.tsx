import React from 'react';
import type { EdgeProps } from 'reactflow';
import type { EdgeType } from '@/types/graph';
import { curveFor } from './shared/edgeGeometry';
import { ACCENT, DASH, EASE, INK, OPACITY, STROKE } from './shared/graphTokens';

/**
 * How an edge is drawn right now.
 *   idle — nothing focused; the resting picture
 *   on   — the edge joins the focused paper to a paper in the visible relation set
 *   peek — as `on`, and the pointer is over that paper's row in the card, panel or story
 *   dim  — something is focused and this edge is not part of it
 */
export type EdgeVisual = 'idle' | 'on' | 'peek' | 'dim';

export type GraphEdgeData = {
  visual: EdgeVisual;
  /** Cosine similarity 0..1 on semantic edges: thicker = closer in meaning. */
  weight?: number;
  /** Layout frame scale, so the bow of a curve matches the homepage's at the same size. */
  scale?: number;
  /** Citation lit colours: the cited paper's year colour and the citing paper's. */
  fromColor?: string;
  toColor?: string;
};

/**
 * Three relationships, three line styles, readable without a legend:
 *   citation  a faint black hairline at rest. Lit, it takes the year ramp (a
 *             gradient from the cited paper's year to the citing one's) and its
 *             dashes travel cited -> citing, so you watch influence arrive at the
 *             paper that builds on it
 *   semantic  faint dashed blue at rest; thickness follows similarity once lit
 *   co_author dotted black; hidden at rest so shared authorship never clutters
 *             the map, and revealed only for the paper you are looking at
 *
 * Every line is the same gentle arc as on the homepage (components/graph/shared/
 * edgeGeometry), not a ruler stroke and not reactflow's S-curve bezier: handles
 * are centred, so a bezier would leave and arrive at odd angles.
 */
function makeEdge(kind: EdgeType) {
  return function CustomEdge({ id, sourceX, sourceY, targetX, targetY, data }: EdgeProps<GraphEdgeData>) {
    const visual = data?.visual ?? 'idle';
    const lit = visual === 'on' || visual === 'peek';
    const peeked = visual === 'peek';
    const w = Math.min(1, Math.max(0, data?.weight ?? 0.6));

    // For citations source is the citing paper, so start the path at the cited
    // end (target): path direction is then the direction influence travels.
    const from = kind === 'citation' ? { x: targetX, y: targetY } : { x: sourceX, y: sourceY };
    const to = kind === 'citation' ? { x: sourceX, y: sourceY } : { x: targetX, y: targetY };
    const { d } = curveFor(kind, from, to, data?.scale ?? 1);

    let stroke = INK;
    let width: number = STROKE.citationRest;
    let opacity: number = OPACITY.citationRest;
    let dash: string | undefined;

    if (kind === 'citation') {
      stroke = lit && !peeked ? `url(#grad-${id})` : INK;
      width = peeked ? STROKE.citationPeek : lit ? STROKE.citationLit : STROKE.citationRest;
      opacity = lit ? 1 : OPACITY.citationRest;
      dash = lit ? DASH.citationLit : undefined;
      if (visual === 'dim') opacity = OPACITY.citationDim;
    } else if (kind === 'semantic_similarity') {
      stroke = ACCENT;
      width = lit ? (peeked ? STROKE.semanticPeek : STROKE.semantic) + w * 1.5 : STROKE.semantic;
      opacity = lit ? OPACITY.lit : 0.14;
      dash = DASH.semantic;
      if (visual === 'dim') opacity = OPACITY.citationDim;
    } else {
      stroke = peeked ? ACCENT : INK;
      width = peeked ? STROKE.coAuthorPeek : STROKE.coAuthor;
      opacity = lit ? OPACITY.lit : 0; // invisible until its paper is focused
      dash = DASH.coAuthor;
    }

    const flowing = kind === 'citation' && lit;

    return (
      <>
        {kind === 'citation' ? (
          <defs>
            {/* Year ramp along the line: the cited paper's colour to the citing one's. */}
            <linearGradient id={`grad-${id}`} gradientUnits="userSpaceOnUse" x1={from.x} y1={from.y} x2={to.x} y2={to.y}>
              <stop offset="0%" stopColor={data?.fromColor ?? INK} />
              <stop offset="100%" stopColor={data?.toColor ?? INK} />
            </linearGradient>
          </defs>
        ) : null}
        <path
          id={id}
          d={d}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={dash}
          className={flowing ? 'react-flow__edge-path tm-flow' : 'react-flow__edge-path'}
          style={
            {
              // Inline, not attributes: reactflow's stylesheet colours
              // .react-flow__edge-path grey, and a class beats an attribute.
              stroke,
              strokeWidth: width,
              opacity,
              // Lines are never targets: they would steal the pointer from the paper they end on.
              pointerEvents: 'none',
              transition: `opacity 400ms ${EASE}, stroke-width 400ms ${EASE}`,
              ...(flowing ? { '--tm-flow-len': DASH.citationFlowLen, '--tm-dur': DASH.citationFlowDur } : {}),
            } as React.CSSProperties
          }
        />
      </>
    );
  };
}

export const CitationEdge = makeEdge('citation');
export const SemanticEdge = makeEdge('semantic_similarity');
export const CoAuthorEdge = makeEdge('co_author');

export const edgeTypes = {
  citation: CitationEdge,
  semantic_similarity: SemanticEdge,
  co_author: CoAuthorEdge,
};
