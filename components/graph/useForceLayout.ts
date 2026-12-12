'use client';

import { useMemo } from 'react';
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from 'd3-force';
import { keepOutRadius } from './nodeSize';
import type { GraphData, GraphViewMode } from '@/types/graph';

/**
 * d3-force layout for the knowledge graph.
 *
 * Replaces the old `(i % 4) * 240` grid, which imposed a structure on the data
 * instead of letting one emerge from it — connected papers could sit far apart
 * and unrelated ones adjacent, so position said nothing true.
 *
 * The simulation is run to completion **synchronously** and the final positions
 * handed to ReactFlow once. An earlier version ticked inside requestAnimationFrame
 * for an animated settle, but that meant the simulation and ReactFlow's drag
 * handling were both writing node positions every frame: dragging a node made it
 * jump or disappear as the two fought. Settling up front costs a few ms for a
 * library of this size and makes dragging behave exactly as you'd expect.
 *
 * The layout is authored in the size of the canvas frame (like the homepage's
 * design space), so fitting it to the screen lands near zoom 1 and node radii in
 * pixels are what the reader actually sees.
 */

type SimNode = SimulationNodeDatum & { id: string; radius: number };
type SimLink = { source: string | SimNode; target: string | SimNode; weight: number; type: string };

export type Positions = Map<string, { x: number; y: number }>;

/** Where years sit along x (flow units), for the layout and for the axis under it. */
export type YearScale = {
  min: number;
  max: number;
  /** Width of one year, in flow units. */
  slot: number;
  /** Total width of the year span. */
  width: number;
  /** Centre x of a year's slot. */
  xOf: (year: number) => number;
  /** Centre x of the "No year" lane, or null when every paper has a year. */
  noYearX: number | null;
  hasYears: boolean;
};

export type Layout = { positions: Positions; yearScale: YearScale };

export type Frame = { w: number; h: number };

const EMPTY_SCALE: YearScale = { min: 0, max: 0, slot: 0, width: 0, xOf: () => 0, noYearX: null, hasYears: false };

/** Deterministic 0..1 from an id (FNV-1a), so jitter and seeds never change between runs. */
function hash01(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * Link distance by edge type. Citation links are the hardest evidence of a real
 * relationship, so they pull tightest; field-overlap fallbacks are the weakest
 * claim and are allowed to sit loose.
 */
function linkDistance(type: string, weight: number): number {
  if (type === 'citation') return 100;
  if (type === 'semantic_similarity') {
    // weight is cosine similarity 0..1 — closer meaning, shorter link.
    return 240 - Math.min(1, Math.max(0, weight)) * 100;
  }
  return 210;
}

function linkStrength(type: string, weight: number): number {
  if (type === 'citation') return 0.8;
  if (type === 'semantic_similarity') return 0.2 + Math.min(1, Math.max(0, weight)) * 0.4;
  return 0.12;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Frame size rounded so a few pixels of resize never re-run the simulation. */
export function bucketFrame(w: number, h: number): Frame {
  if (w <= 0 || h <= 0) return { w: 0, h: 0 };
  return { w: Math.max(400, Math.round(w / 100) * 100), h: Math.max(300, Math.round(h / 100) * 100) };
}

export function useForceLayout(
  data: GraphData,
  radii: Map<string, number>,
  viewMode: GraphViewMode,
  frame: Frame,
  k: number
): Layout {
  // Recompute only when the graph, the sizing, the frame bucket or the view mode
  // actually change — not on every refetch that returns an identical graph with a
  // new identity.
  const signature = useMemo(
    () =>
      data.nodes.map((n) => `${n.id}:${Math.round(radii.get(n.id) ?? 0)}:${n.paper.year || 0}`).join(',') +
      '|' +
      data.edges.map((e) => `${e.source}>${e.target}:${e.type}`).join(',') +
      '|' +
      viewMode +
      '|' +
      frame.w +
      'x' +
      frame.h,
    [data, radii, viewMode, frame.w, frame.h]
  );

  return useMemo<Layout>(() => {
    const positions: Positions = new Map();
    if (data.nodes.length === 0 || frame.w === 0) return { positions, yearScale: EMPTY_SCALE };

    const years = data.nodes.map((n) => n.paper.year).filter((y) => y > 0);
    const hasYears = years.length > 0;
    const minYear = hasYears ? Math.min(...years) : 0;
    const maxYear = hasYears ? Math.max(...years) : 0;
    const nYears = hasYears ? maxYear - minYear + 1 : 0;
    const hasNoYear = hasYears && data.nodes.some((n) => !(n.paper.year > 0));
    const timeline = viewMode === 'timeline' && hasYears;

    const byYear = new Map<string, number>(data.nodes.map((n) => [n.id, n.paper.year > 0 ? n.paper.year : 0]));
    // Timeline circles only need to clear each other; cluster leaves room for labels.
    const keepOut = (r: number) => (timeline ? r + 8 : keepOutRadius(r));

    // --- x scale (timeline) ---
    const padX = 56 * k;
    const laneW = hasNoYear ? 110 * k : 0;
    const slot = timeline ? clamp((frame.w - padX * 2 - laneW) / nYears, 28, 130) : 0;
    const total = slot * nYears;
    const left = -(total + laneW) / 2;
    const yearsLeft = left + laneW;
    const xOf = (year: number) => yearsLeft + (year - minYear + 0.5) * slot;
    const noYearX = hasNoYear ? left + laneW / 2 : null;

    // --- vertical room: the frame, grown when a crowded year needs more ---
    const availH = frame.h * 0.88;
    let H = availH;
    let W = frame.w * 0.9;
    if (timeline) {
      const column = new Map<number, number>();
      for (const n of data.nodes) {
        const y = byYear.get(n.id) ?? 0;
        column.set(y, (column.get(y) ?? 0) + 2 * keepOut(radii.get(n.id) ?? 20));
      }
      // Jitter lets neighbouring years share some height, hence the divisor.
      H = Math.max(availH, Math.max(...Array.from(column.values())) / 1.5);
    } else {
      const area = data.nodes.reduce((sum, n) => sum + Math.PI * keepOut(radii.get(n.id) ?? 20) ** 2, 0);
      const crowd = Math.max(1, Math.sqrt(area / (W * H * 0.42)));
      W *= crowd;
      H *= crowd;
    }

    const simNodes: SimNode[] = data.nodes.map((n, i) => {
      const r = radii.get(n.id) ?? 20;
      const year = byYear.get(n.id) ?? 0;
      if (timeline) {
        const jx = (hash01(n.id) * 2 - 1) * 0.3 * slot;
        const x = (year > 0 ? xOf(year) : noYearX ?? 0) + jx;
        // Pinned on x: the year is the one thing position must say truthfully.
        return { id: n.id, radius: r, x, fx: x, y: (hash01(n.id, 7) - 0.5) * H * 0.7 };
      }
      // Seed on a circle: identical starting points make the first ticks explode.
      const angle = (i / data.nodes.length) * Math.PI * 2;
      return { id: n.id, radius: r, x: Math.cos(angle) * W * 0.3, y: Math.sin(angle) * H * 0.3 };
    });

    const byId = new Map(simNodes.map((n) => [n.id, n]));
    const simLinks: SimLink[] = data.edges
      .filter((e) => byId.has(e.source) && byId.has(e.target))
      .map((e) => ({ source: e.source, target: e.target, weight: e.weight ?? 0, type: e.type }));

    const sim = forceSimulation<SimNode>(simNodes)
      .force(
        'link',
        forceLink<SimNode, SimLink>(simLinks)
          .id((d) => d.id)
          .distance((l) => linkDistance(l.type, l.weight) * k)
          // With x pinned, links only pull papers level; keep that gentle so years
          // don't collapse into a single horizontal band.
          .strength((l) => linkStrength(l.type, l.weight) * (timeline ? 0.15 : 1))
      )
      // Charge scales with radius so large nodes claim proportionate space
      // instead of swallowing their neighbours.
      .force('charge', forceManyBody<SimNode>().strength((d) => -(timeline ? 140 : 90) * k - d.radius * (timeline ? 6 : 5)))
      // Hard separation: the circles may not overlap, whatever the other forces want.
      .force('collide', forceCollide<SimNode>().radius((d) => keepOut(d.radius)).strength(1))
      .stop();

    // Timeline: keep papers inside the frame-sized band. (Cluster is shaped by
    // gentle x/y springs instead, wider than tall like the frame, with no hard edge.)
    const bounds = () => {
      for (const n of simNodes) {
        const mx = W / 2 - n.radius - 6;
        const my = H / 2 - n.radius - 6;
        if (!timeline) n.x = clamp(n.x ?? 0, -mx, mx);
        n.y = clamp(n.y ?? 0, -my, my);
      }
    };
    if (timeline) sim.force('bounds', bounds);

    if (timeline) {
      sim.force('y', forceY<SimNode>(0).strength(0.03));
    } else {
      sim.force('center', forceCenter(0, 0)).force('x', forceX<SimNode>(0).strength(0.02)).force('y', forceY<SimNode>(0).strength(0.02 * (W / H)));
    }

    // Run to a settled state up front. 400 ticks is comfortably past convergence
    // for libraries of this size and takes only a few milliseconds.
    sim.tick(400);

    // A cluster settles roughly round, but the canvas is wide: stretch it
    // sideways to the frame's aspect. Pulling points apart along one axis can't
    // create overlaps, so no re-settling is needed.
    if (!timeline && simNodes.length > 2) {
      const xs = simNodes.map((n) => n.x ?? 0);
      const ys = simNodes.map((n) => n.y ?? 0);
      const bw = Math.max(...xs) - Math.min(...xs);
      const bh = Math.max(...ys) - Math.min(...ys);
      const stretch = clamp((frame.w / (frame.h * 0.95)) / Math.max(0.3, bw / Math.max(1, bh)), 1, 1.7);
      for (const n of simNodes) n.x = (n.x ?? 0) * stretch;
    }
    sim.stop();

    for (const n of simNodes) positions.set(n.id, { x: n.x ?? 0, y: n.y ?? 0 });

    const yearScale: YearScale = hasYears
      ? { min: minYear, max: maxYear, slot, width: total, xOf, noYearX, hasYears }
      : EMPTY_SCALE;
    return { positions, yearScale };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}
