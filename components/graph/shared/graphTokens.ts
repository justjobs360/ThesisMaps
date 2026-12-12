/**
 * Visual constants for the graph, shared by the homepage preview and the real
 * graph so the two cannot drift apart.
 */

export const INK = '#000000';
export const ACCENT = '#0066FF';
export const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** Node label size in screen pixels. */
export const LABEL_PX = 12;

/** Stroke widths. */
export const STROKE = {
  citationRest: 1.25,
  citationLit: 2.75,
  citationPeek: 3.5,
  semantic: 1.5,
  semanticPeek: 2.5,
  coAuthor: 2.5,
  coAuthorPeek: 3.5,
  node: 2,
  nodeFocus: 3,
};

/** Dash patterns. A lit citation's dashes flow; the flow length is one full period. */
export const DASH = {
  citationLit: '12 9',
  citationFlowLen: 21,
  citationFlowDur: '0.9s',
  semantic: '5 5',
  coAuthor: '0.1 7',
};

export const OPACITY = {
  citationRest: 0.24,
  citationDim: 0.05,
  nodeDim: 0.2,
  /** Semantic and co-author lines when lit. */
  lit: 0.85,
};

/** Ring radii around a node: the dashed seed ring and the accent peek ring. */
export const SEED_RING_OFFSET = 11;
export const PEEK_RING_OFFSET = 6;
