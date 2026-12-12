import React from 'react';
import { Handle, Position } from 'reactflow';
import type { NodeProps } from 'reactflow';
import type { GraphNode, HeatmapMode } from '@/types/graph';
import { nodeColor } from './nodeColor';
import { ACCENT, EASE, INK, OPACITY, PEEK_RING_OFFSET, SEED_RING_OFFSET, STROKE } from './shared/graphTokens';

/**
 * A paper as a circle, sized by importance.
 *
 * Circles because edges can meet them from any direction without the elbowing
 * that fixed left/right handles forced on rectangles, and because area reads as
 * magnitude — which is the point of sizing by citations or connectedness.
 *
 * Brutalist rather than soft: flat fill, black outline, and a hard offset shadow
 * when focused. No gradients, no blur, no glow. Tokens are shared with the
 * homepage preview. The "Surname Year" label is not drawn here: one screen-space
 * overlay (LabelLayer) owns every label so they stay one size at any zoom.
 */
export type PaperNodeData = GraphNode & {
  heatmapMode: HeatmapMode;
  maxCitations: number;
  yearRange: { min: number; max: number };
  radius: number;
  /** Something is focused and this node is neither it nor in its visible relations. */
  dimmed: boolean;
  /** This node is the focus, or in the focus's visible relation set. */
  highlighted: boolean;
  /** This node is the focus itself (hovered, else selected). */
  focused: boolean;
  /** The pointer is over this paper's row in the card, panel or story. */
  peeked: boolean;
  /** "Vaswani 2017", used by the label overlay and the export. */
  label: string;
  /** The most-cited paper: the tour's demo target. */
  isDemo: boolean;
};

const SHADOW_OFFSET = 4;

function PaperNodeImpl({ data }: NodeProps<PaperNodeData>) {
  const fill = nodeColor(data, data.heatmapMode, data.maxCitations, data.yearRange);
  const r = data.radius;
  const size = r * 2;
  const isFocus = data.focused;

  return (
    <div
      className="relative"
      data-tour="graph-node"
      data-tour-demo={data.isDemo ? '' : undefined}
      style={{
        width: size,
        height: size,
        opacity: data.dimmed ? OPACITY.nodeDim : 1,
        transition: `opacity 400ms ${EASE}`,
      }}
    >
      {/* Both handles sit dead-centre and hidden, so edges run centre-to-centre
          and their endpoints are covered by the circle itself. */}
      <Handle
        type="target"
        position={Position.Left}
        className="!opacity-0 !pointer-events-none"
        style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
      />

      {/* Hard offset shadow: focus lifts the paper, as on the homepage. */}
      <span
        className="absolute rounded-full pointer-events-none"
        style={{
          width: size,
          height: size,
          left: SHADOW_OFFSET,
          top: SHADOW_OFFSET,
          backgroundColor: INK,
          opacity: isFocus ? 1 : 0,
          transition: `opacity 200ms ${EASE}`,
        }}
        aria-hidden
      />
      {data.peeked ? (
        <span
          className="absolute rounded-full pointer-events-none"
          style={{ inset: -(PEEK_RING_OFFSET + 1.5), border: `3px solid ${ACCENT}` }}
          aria-hidden
        />
      ) : null}
      <span
        className="absolute inset-0 rounded-full cursor-pointer"
        style={{
          backgroundColor: fill,
          border: `${isFocus ? STROKE.nodeFocus : STROKE.node}px solid ${INK}`,
          transition: `border-width 200ms ${EASE}`,
        }}
      />
      {/* Dashed seed ring, as on the homepage preview. */}
      {data.type === 'seed' ? (
        <span
          className="absolute rounded-full pointer-events-none"
          style={{ inset: -SEED_RING_OFFSET, border: `1.5px dashed ${ACCENT}`, opacity: 0.6 }}
          aria-hidden
        />
      ) : null}
      {data.isBookmarked ? (
        <span
          className="absolute w-3 h-3 border-2 border-black bg-white"
          style={{ top: -4, right: -4 }}
          aria-hidden
        />
      ) : null}

      <Handle
        type="source"
        position={Position.Right}
        className="!opacity-0 !pointer-events-none"
        style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
      />
    </div>
  );
}

// Memoised so recolouring or selecting doesn't re-render every node.
export const PaperNode = React.memo(PaperNodeImpl);
