import type { EdgeType } from '@/types/graph';

/**
 * Edge geometry shared by the homepage preview and the real graph, so a line is
 * the same shape in both. Every line is a gentle quadratic arc: it reads as a
 * link rather than a ruler stroke, and two different edges between one pair of
 * papers bow to opposite sides instead of overlapping.
 */

type Pt = { x: number; y: number };

export type CurveOpts = {
  /** Bow as a fraction of the chord length... */
  frac: number;
  /** ...capped at this many pixels (before `scale`). */
  cap: number;
  /** Which side of the chord the arc bows to. */
  sign?: 1 | -1;
  /** Screen scale the cap is drawn at (the homepage's k, or the graph's zoom). */
  scale?: number;
};

export type Curve = {
  d: string;
  /** Arc length, for draw-in dash arrays. */
  length: number;
  /** Control point. */
  cx: number;
  cy: number;
};

/** Samples used to approximate the arc length. */
const SAMPLES = 16;

/**
 * Quadratic arc from a to b. For citations call with a = the cited (older) paper
 * and b = the citing one, so dashes flow forward in time and gradients run a -> b.
 */
export function curvePath(a: Pt, b: Pt, { frac, cap, sign = 1, scale = 1 }: CurveOpts): Curve {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const chord = Math.hypot(dx, dy);
  const bow = Math.min(frac * chord, cap * scale) * sign;
  const cx = (a.x + b.x) / 2 + (dy / (chord || 1)) * bow;
  const cy = (a.y + b.y) / 2 - (dx / (chord || 1)) * bow;
  const d = `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
  if (chord === 0) return { d, length: 0, cx, cy };

  let length = 0;
  let px = a.x;
  let py = a.y;
  for (let i = 1; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const u = 1 - t;
    const x = u * u * a.x + 2 * u * t * cx + t * t * b.x;
    const y = u * u * a.y + 2 * u * t * cy + t * t * b.y;
    length += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return { d, length, cx, cy };
}

/** Curve strength per edge type: the one place it is decided. */
export const EDGE_CURVE: Record<EdgeType, { frac: number; cap: number; sign: 1 | -1 }> = {
  citation: { frac: 0.12, cap: 40, sign: 1 },
  semantic_similarity: { frac: 0.2, cap: 60, sign: -1 },
  co_author: { frac: 0.3, cap: 80, sign: 1 },
};

export function curveFor(type: EdgeType, a: Pt, b: Pt, scale = 1): Curve {
  return curvePath(a, b, { ...EDGE_CURVE[type], scale });
}
