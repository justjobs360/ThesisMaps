import type { GraphData, GraphNode, NodeSizeMode } from '@/types/graph';

/**
 * Node radius in px.
 *
 * The old grid gave every paper an identical 180x70 box, so a 11,500-citation
 * foundational paper carried exactly the same visual weight as one with zero
 * citations. Radius now encodes importance.
 *
 * Area (not radius) is proportional to the metric — that's the honest encoding,
 * since the eye reads circle area as magnitude. A sqrt scale gets us there, and
 * it also keeps a single runaway outlier from flattening everything else, which
 * a linear scale would.
 */

// The homepage preview's bounds, so the same paper is the same size in both.
export const MIN_RADIUS = 13;
export const MAX_RADIUS = 44;
export const UNIFORM_RADIUS = 20;

/** Design-space width the radii are authored for (the homepage frame). */
export const DESIGN_W = 1080;

/**
 * Scale from the canvas frame to the design space, so a narrow screen shrinks the
 * layout gently and a wide one never balloons it.
 */
export function frameScale(frameW: number): number {
  return Math.min(1.3, Math.max(0.7, frameW / DESIGN_W));
}

/**
 * Keep-out radius used by the force simulation.
 *
 * Bigger than the circle itself so neighbours leave room for a label. Labels are
 * placed on screen afterwards (beside or above a circle when below is taken), so
 * the floor only has to keep circles from crowding: tighter than it was when each
 * node carried its own pill, which is what made the graph read as sparse.
 */
export function keepOutRadius(radius: number): number {
  return Math.max(radius + 14, 40);
}

/**
 * Area-proportional radius for one value, relative to the largest in view. The
 * homepage preview calls this directly with its own radius bounds.
 */
export function sqrtRadius(value: number, max: number, minR = MIN_RADIUS, maxR = MAX_RADIUS): number {
  const t = max > 0 ? Math.sqrt(Math.max(0, value)) / Math.sqrt(max) : 0;
  return minR + t * (maxR - minR);
}

/** How many edges each node has within this graph. */
export function degreeMap(data: GraphData): Map<string, number> {
  const degrees = new Map<string, number>();
  for (const n of data.nodes) degrees.set(n.id, 0);
  for (const e of data.edges) {
    degrees.set(e.source, (degrees.get(e.source) ?? 0) + 1);
    degrees.set(e.target, (degrees.get(e.target) ?? 0) + 1);
  }
  return degrees;
}

function metricFor(node: GraphNode, mode: NodeSizeMode, degrees: Map<string, number>): number {
  if (mode === 'connections') return degrees.get(node.id) ?? 0;
  return Math.max(0, node.paper.citationCount || 0);
}

/**
 * Builds a radius lookup for the whole graph. Scaling is relative to the largest
 * value present, so the biggest paper in *this* library always reaches MAX_RADIUS
 * (times `k`, the frame scale) and the spread stays readable whatever the
 * absolute numbers are.
 */
export function radiusMap(data: GraphData, mode: NodeSizeMode, k = 1): Map<string, number> {
  const radii = new Map<string, number>();

  if (mode === 'uniform') {
    for (const n of data.nodes) radii.set(n.id, UNIFORM_RADIUS * k);
    return radii;
  }

  const degrees = degreeMap(data);
  const values = data.nodes.map((n) => metricFor(n, mode, degrees));
  const max = Math.max(...values, 0);

  for (let i = 0; i < data.nodes.length; i++) {
    const node = data.nodes[i]!;
    const value = values[i] ?? 0;
    // sqrt so AREA tracks the metric; guard max=0 (e.g. a library where nothing
    // has citations yet) so every node falls back to the same readable size.
    radii.set(node.id, sqrtRadius(value, max, MIN_RADIUS * k, MAX_RADIUS * k));
  }

  return radii;
}
