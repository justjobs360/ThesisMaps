'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactFlow, {
  Background, MiniMap, useNodesState, useEdgesState, useReactFlow,
  type Edge, type NodeChange, type NodeMouseHandler,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink } from 'lucide-react';
import { BetterWork } from './BetterWork';
import { PaperNode, type PaperNodeData } from './PaperNode';
import { edgeTypes, type GraphEdgeData } from './EdgeTypes';
import { GraphControls } from './GraphControls';
import { AxisStrip, HoverLayer, LabelLayer } from './GraphOverlays';
import { GraphLegend } from './GraphLegend';
import { InsightStrip, type LibrarySummary, type StoryFocus } from './InsightStrip';
import { tourBus } from './tourBus';
import { nodeColor } from './nodeColor';
import { frameScale, radiusMap } from './nodeSize';
import { bucketFrame, useForceLayout } from './useForceLayout';
import { byline, shortLabel } from './shared/labels';
import { curveFor } from './shared/edgeGeometry';
import { lineColorFor } from './shared/lineColors';
import { ACCENT, INK } from './shared/graphTokens';
import {
  RELATION_KINDS, RELATION_LABEL, ROLE_HINT, ROLE_LABEL, computeFocus, getRelations,
  type Related, type RelationKind,
} from './shared/relations';
import { Badge } from '@/components/ui/Badge';
import type { GraphData, GraphMeta, HeatmapMode, NodeSizeMode, GraphViewMode } from '@/types/graph';

const nodeTypes = { paper: PaperNode };

const PANEL_W = 340;
/** Grace period so the cursor can cross from a node into its card. */
const HOVER_CLOSE_MS = 160;
/** How long the pointer rests on a paper before its card opens. */
const HOVER_OPEN_MS = 110;
/** Longer when the pointer leaves downward: it is probably heading for the axis and story strips. */
const HOVER_CLOSE_DOWN_MS = 600;
/** The homepage graph's margin round the papers, and the zoom it never exceeds. */
const FIT_PAD = 0.07;
/** The controls column (and minimap) the papers are kept clear of on wide canvases. */
const CONTROLS_W = 210;
/** Controls column width plus its right margin and a gutter: what the legend row must not run under. */
const CONTROLS_CLEAR = 224;
/** The legend row along the top of the canvas, for the layout frame (the fit uses its measured height). */
const LEGEND_H = 56;

type KnowledgeGraphProps = {
  data: GraphData;
  showMinimap: boolean;
  heatmapMode: HeatmapMode;
  onToggleMinimap: () => void;
  onHeatmapChange: (mode: HeatmapMode) => void;
  /** Enables "Better or newer work" in the node detail panel. */
  projectId?: string;
  /** A paper was added from the panel; reload the graph data. */
  onLibraryChange?: () => void;
  /** How the graph was assembled; `partial` shows a quiet "couldn't load some links" note. */
  meta?: GraphMeta | null;
  /** Re-attempt the links that failed (the page wires this to a forced refresh). */
  onRetry?: () => void;
};

const ALL_KINDS = new Set<RelationKind>(RELATION_KINDS);

export function KnowledgeGraph({
  data,
  showMinimap,
  heatmapMode,
  onToggleMinimap,
  onHeatmapChange,
  projectId,
  onLibraryChange,
  meta,
  onRetry,
}: KnowledgeGraphProps) {
  const [sizeMode, setSizeMode] = useState<NodeSizeMode>('citations');
  const [viewMode, setViewMode] = useState<GraphViewMode>('timeline');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  /** Related papers under the pointer inside the hover card, panel or story strip. */
  const [peek, setPeek] = useState<ReadonlySet<string> | null>(null);
  /** Relation types the pinned selection is filtered to. */
  const [kinds, setKinds] = useState<ReadonlySet<RelationKind>>(ALL_KINDS);
  const [storyCollapsed, setStoryCollapsed] = useState(false);

  // The canvas frame (not the whole component: the axis and story strips sit below it).
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [bounds, setBounds] = useState({ w: 0, h: 0 });
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => setBounds({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const maxCitations = useMemo(
    () => data.nodes.reduce((m, n) => Math.max(m, n.paper.citationCount || 0), 0),
    [data.nodes]
  );

  const yearRange = useMemo(() => {
    const years = data.nodes.map((n) => n.paper.year).filter((y) => y > 0);
    return years.length
      ? { min: Math.min(...years), max: Math.max(...years) }
      : { min: 1990, max: new Date().getFullYear() };
  }, [data.nodes]);

  // The layout is authored in the canvas frame's size, bucketed so a few pixels of
  // resize don't re-run the simulation; k scales radii and curves with the frame.
  const insetR = bounds.w >= 900 ? CONTROLS_W : 0;
  const insetT = bounds.w >= 640 ? LEGEND_H : 0;
  const frame = useMemo(() => bucketFrame(bounds.w - insetR, bounds.h - insetT), [bounds.w, bounds.h, insetR, insetT]);
  const k = frameScale(frame.w);

  // Radii drive both the visual encoding and the simulation's collision/charge.
  const radii = useMemo(() => radiusMap(data, sizeMode, k), [data, sizeMode, k]);

  const layout = useForceLayout(data, radii, viewMode, frame, k);
  const { positions, yearScale } = layout;
  /** The axis only exists when years do: a library with none falls back to the cluster layout. */
  const timelineOn = viewMode === 'timeline' && yearScale.slot > 0;

  const labelOf = useMemo(() => {
    const m = new Map(data.nodes.map((n) => [n.id, shortLabel(n.paper.authors, n.paper.year, n.paper.title)]));
    return (id: string) => m.get(id) ?? '';
  }, [data.nodes]);

  /** The most-cited paper is the tour's demo target. */
  const demoId = useMemo(
    () =>
      data.nodes.reduce<{ id: string | null; c: number }>(
        (b, n) => ((n.paper.citationCount || 0) > b.c ? { id: n.id, c: n.paper.citationCount || 0 } : b),
        { id: null, c: -1 }
      ).id,
    [data.nodes]
  );

  const selectedNode = useMemo(() => data.nodes.find((n) => n.id === selectedId) ?? null, [data.nodes, selectedId]);
  const selectedPaper = selectedNode?.paper ?? null;

  /** Hover wins over the pinned selection while the pointer is on a paper. */
  const focusId = hoveredId ?? selectedId;

  const focus = useMemo(() => {
    if (!focusId) return null;
    // The relation chips filter the pinned selection only; hovering shows everything.
    const filter = hoveredId || kinds.size === ALL_KINDS.size ? null : kinds;
    return computeFocus(focusId, data.edges, filter, peek);
  }, [focusId, hoveredId, kinds, peek, data.edges]);

  const [nodes, setNodes, onNodesChange] = useNodesState<PaperNodeData>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<GraphEdgeData>([]);

  const { zoomIn, zoomOut, setViewport, getViewport } = useReactFlow();
  const panelOpen = selectedId !== null;
  /** The user has panned or zoomed since the camera was last fitted. */
  const userMoved = useRef(false);

  // LAYOUT — runs only when the simulation produces new coordinates (new data,
  // different sizing, a frame-size bucket or a view-mode switch). Kept separate
  // from the appearance effect below so that selecting or recolouring a node
  // never resets a position the user has dragged.
  useEffect(() => {
    if (positions.size === 0) {
      setNodes([]);
      return;
    }
    setNodes(
      data.nodes.map((gn) => {
        const radius = radii.get(gn.id) ?? 20;
        return {
          id: gn.id,
          type: 'paper',
          position: positions.get(gn.id) ?? { x: 0, y: 0 },
          data: {
            ...gn,
            heatmapMode,
            maxCitations,
            yearRange,
            radius,
            dimmed: false,
            highlighted: false,
            focused: false,
            peeked: false,
            label: labelOf(gn.id),
            isDemo: gn.id === demoId,
          },
        };
      })
    );
    // Deliberately keyed on layout inputs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positions, setNodes]);

  // APPEARANCE — colour, dim/highlight and labels. Rewrites `data` in place and
  // leaves `position` untouched, so dragging survives.
  useEffect(() => {
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        data: {
          ...n.data,
          heatmapMode,
          maxCitations,
          yearRange,
          radius: radii.get(n.id) ?? n.data.radius,
          dimmed: focus ? !focus.nodes.has(n.id) : false,
          highlighted: focus ? focus.nodes.has(n.id) : false,
          focused: focusId === n.id,
          peeked: peek?.has(n.id) ?? false,
          label: labelOf(n.id),
          isDemo: n.id === demoId,
        },
      }))
    );
  }, [heatmapMode, maxCitations, yearRange, focus, focusId, peek, radii, labelOf, demoId, setNodes]);

  useEffect(() => {
    const yearOf = new Map(data.nodes.map((n) => [n.id, n.paper.year]));
    // A paper with no year borrows its neighbour's colour rather than reading as the oldest.
    const colour = (year: number | undefined, other: number | undefined) =>
      lineColorFor(year || other || yearRange.max, yearRange);
    const next: Edge<GraphEdgeData>[] = data.edges.map((e) => {
      const state = focus?.edges.get(e.id);
      const visual = !focus ? 'idle' : state === 'peek' ? 'peek' : state === 'on' ? 'on' : 'dim';
      // For citations source cites target: the line runs target (cited) -> source (citing).
      const cited = yearOf.get(e.target);
      const citing = yearOf.get(e.source);
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        type: e.type,
        // Always beneath the papers: a raised edge layer paints over the circles and,
        // worse, intercepts the pointer where a lit line ends, dropping the hover.
        zIndex: 0,
        data: { visual, weight: e.weight, scale: k, fromColor: colour(cited, citing), toColor: colour(citing, cited) },
      };
    });
    setEdges(next);
  }, [data.nodes, data.edges, focus, k, yearRange, setEdges]);

  // Fit AFTER the nodes have been measured. ReactFlow's `fitView` prop runs at
  // mount, when nodes are still at their default position and have no measured
  // size, so it zoomed all the way in to a zero-size bounding box. Fits again for
  // a new layout (data, view or size mode) and, debounced, when the canvas is
  // resized. Never on select: pinning a paper must not move the camera.
  const fitted = useRef(false);
  // Fits the papers into the canvas minus the controls column, at zoom <= 1. Done
  // from the layout rather than the measured DOM so it is deterministic.
  const fit = useCallback(
    (duration: number) => {
      if (positions.size === 0 || bounds.w === 0) return;
      userMoved.current = false;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      positions.forEach((p, id) => {
        const r = (radii.get(id) ?? 20) + 12; // seed ring
        x0 = Math.min(x0, p.x - r);
        y0 = Math.min(y0, p.y - r);
        x1 = Math.max(x1, p.x + r);
        y1 = Math.max(y1, p.y + r + 14); // room for a label beneath
      });
      // The pinned panel covers the right of the pane, so papers fit into what is left.
      const availW = bounds.w - insetR - (panelOpen ? PANEL_W : 0);
      // Read at fit time: the legend wraps onto a second row when the panel opens.
      const legendH = containerRef.current?.querySelector<HTMLElement>('[data-tour=graph-legend]')?.offsetHeight ?? 0;
      const fitT = legendH > 0 && bounds.w >= 640 ? legendH + 22 : 0;
      const availH = bounds.h - fitT;
      const zoom = Math.max(0.05, Math.min(1, (availW * (1 - 2 * FIT_PAD)) / (x1 - x0), (availH * (1 - 2 * FIT_PAD)) / (y1 - y0)));
      void setViewport(
        { zoom, x: availW / 2 - ((x0 + x1) / 2) * zoom, y: fitT + availH / 2 - ((y0 + y1) / 2) * zoom },
        { duration }
      );
    },
    [positions, radii, bounds.w, bounds.h, insetR, panelOpen, setViewport]
  );
  const fitRef = useRef(fit);
  fitRef.current = fit;

  useEffect(() => {
    if (positions.size === 0) {
      fitted.current = false;
      return;
    }
    const t = setTimeout(() => {
      fitRef.current(fitted.current ? 300 : 0);
      fitted.current = true;
    }, 60);
    return () => clearTimeout(t);
  }, [positions]);

  useEffect(() => {
    if (!fitted.current) return;
    const t = setTimeout(() => fitRef.current(200), 200);
    return () => clearTimeout(t);
  }, [bounds.w, bounds.h]);

  // The panel opening or closing (not switching between pinned papers, not hover)
  // refits into the space the panel leaves. If the user has moved the camera since,
  // it is only touched when a paper would otherwise end up under the panel.
  const prevPanel = useRef(panelOpen);
  useEffect(() => {
    if (prevPanel.current === panelOpen) return;
    prevPanel.current = panelOpen;
    if (!fitted.current) return;
    if (userMoved.current) {
      if (!panelOpen) return;
      const v = getViewport();
      let covered = false;
      positions.forEach((p, id) => {
        if ((p.x + (radii.get(id) ?? 20) + 12) * v.zoom + v.x > bounds.w - PANEL_W) covered = true;
      });
      if (!covered) return;
    }
    // A beat later, so the legend has re-wrapped and reported its height.
    setTimeout(() => fitRef.current(300), 150);
  }, [panelOpen, positions, radii, bounds.w, getViewport]);

  // --- hover with a grace period ---
  const cancelClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);
  // Hover intent: a card opens only once the pointer has rested on a paper for a
  // moment, so sweeping across the map doesn't flash a card on every paper passed
  // (each card also covers its neighbours). Moving paper to paper while a card is
  // already open switches at once.
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoveredRef = useRef<string | null>(null);
  hoveredRef.current = hoveredId;
  const cancelOpen = useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current);
    openTimer.current = null;
  }, []);
  useEffect(() => cancelOpen, [cancelOpen]);
  const scheduleClose = useCallback(
    (ms = HOVER_CLOSE_MS) => {
      cancelClose();
      cancelOpen();
      closeTimer.current = setTimeout(() => {
        setHoveredId(null);
        setPeek(null);
      }, ms);
    },
    [cancelClose, cancelOpen]
  );
  const closeNow = useCallback(() => {
    cancelClose();
    cancelOpen();
    setHoveredId(null);
    setPeek(null);
  }, [cancelClose, cancelOpen]);
  useEffect(() => cancelClose, [cancelClose]);

  const onNodeMouseEnter: NodeMouseHandler = useCallback(
    (_, node) => {
      cancelClose();
      cancelOpen();
      if (hoveredRef.current) {
        setHoveredId(node.id);
        return;
      }
      openTimer.current = setTimeout(() => setHoveredId(node.id), HOVER_OPEN_MS);
    },
    [cancelClose, cancelOpen]
  );

  const onNodeMouseLeave: NodeMouseHandler = useCallback(
    (e) => scheduleClose(e.movementY > 2 ? HOVER_CLOSE_DOWN_MS : HOVER_CLOSE_MS),
    [scheduleClose]
  );
  // The card, axis and story strip all use this; leaving downward gets the longer grace.
  const onLeaveSurface = useCallback(
    (e?: React.MouseEvent) => scheduleClose(e && e.movementY > 2 ? HOVER_CLOSE_DOWN_MS : HOVER_CLOSE_MS),
    [scheduleClose]
  );

  const select = useCallback(
    (id: string) => {
      closeNow();
      setSelectedId(id);
      setKinds(ALL_KINDS);
    },
    [closeNow]
  );

  const onNodeClick: NodeMouseHandler = useCallback((_, node) => select(node.id), [select]);

  const clearSelection = useCallback(() => {
    closeNow();
    setSelectedId(null);
    setKinds(ALL_KINDS);
  }, [closeNow]);

  // Escape lets go of the pin, like clicking empty canvas.
  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) clearSelection();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panelOpen, clearSelection]);

  // The product tour drives the graph through the bus (components/graph/tourBus.ts).
  // The view the reader had is kept here so the tour can hand it back.
  const viewRef = useRef(viewMode);
  viewRef.current = viewMode;
  const viewBeforeTour = useRef<GraphViewMode | null>(null);
  useEffect(() => {
    const paper = (id: string | null) => (id === 'demo' ? demoId : id);
    const offs = [
      tourBus.on('graph:select', (id) => {
        const target = paper(id);
        if (target) select(target);
        else clearSelection();
      }),
      tourBus.on('graph:view', (view) => {
        if (view === 'restore') {
          if (viewBeforeTour.current) setViewMode(viewBeforeTour.current);
          viewBeforeTour.current = null;
          return;
        }
        viewBeforeTour.current ??= viewRef.current;
        setViewMode(view);
      }),
      tourBus.on('graph:hover', (id) => {
        const target = paper(id);
        if (target) {
          cancelClose();
          setHoveredId(target);
        } else closeNow();
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [demoId, select, clearSelection, cancelClose, closeNow]);

  const toggleKind = useCallback((k: RelationKind) => {
    setKinds((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }, []);

  // A year is the one thing position says truthfully on the timeline, so dragging
  // there moves a paper up and down only.
  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      if (!timelineOn) return onNodesChange(changes);
      onNodesChange(
        changes.map((c) => {
          if (c.type !== 'position' || !c.position) return c;
          const home = positions.get(c.id);
          return home ? { ...c, position: { x: home.x, y: c.position.y } } : c;
        })
      );
    },
    [timelineOn, positions, onNodesChange]
  );

  // --- hover card ---
  const hoverNode = hoveredId ? nodes.find((n) => n.id === hoveredId) : undefined;
  const hoverData = hoverNode ? data.nodes.find((n) => n.id === hoverNode.id) : undefined;
  const hoverRelations = useMemo(
    () => (hoveredId ? getRelations(hoveredId, data.edges) : null),
    [hoveredId, data.edges]
  );
  const cardBounds = { w: Math.max(0, bounds.w - (selectedPaper ? PANEL_W : 0)), h: bounds.h };

  const selectedRelations = useMemo(
    () => (selectedId ? getRelations(selectedId, data.edges) : null),
    [selectedId, data.edges]
  );

  // --- insight strip ---
  const storyFocus = useMemo<StoryFocus | null>(() => {
    if (!focusId) return null;
    const n = data.nodes.find((x) => x.id === focusId);
    if (!n) return null;
    return {
      id: n.id,
      label: labelOf(n.id),
      title: n.paper.title,
      citations: n.paper.citationCount || 0,
      authors: n.paper.authors.map((a) => a.name),
      year: n.paper.year,
      relations: getRelations(n.id, data.edges),
      pinned: !hoveredId && selectedId === n.id,
    };
  }, [focusId, hoveredId, selectedId, data.nodes, data.edges, labelOf]);

  const summary = useMemo<LibrarySummary>(() => {
    const builtOn = new Map<string, number>();
    for (const e of data.edges) if (e.type === 'citation') builtOn.set(e.target, (builtOn.get(e.target) ?? 0) + 1);
    const top = Array.from(builtOn.entries()).sort((a, b) => b[1] - a[1])[0];
    const years = data.nodes.some((n) => n.paper.year > 0);
    return {
      papers: data.nodes.length,
      years: years ? yearRange : null,
      anchor: top ? { label: labelOf(top[0]), builtOnBy: top[1] } : null,
    };
  }, [data.nodes, data.edges, yearRange, labelOf]);

  const handleExport = useCallback(() => {
    if (nodes.length === 0) return;
    const pad = 90;
    // Positions are centres (nodeOrigin 0.5/0.5). The +40 on the vertical
    // extent leaves room for the label block beneath each node.
    const pts = nodes.map((n) => ({ x: n.position.x, y: n.position.y, r: n.data.radius }));
    const minX = Math.min(...pts.map((p) => p.x - p.r));
    const minY = Math.min(...pts.map((p) => p.y - p.r));
    const width = Math.max(...pts.map((p) => p.x + p.r)) - minX + pad * 2;
    const height = Math.max(...pts.map((p) => p.y + p.r + 40)) - minY + pad * 2;
    const pos = new Map(nodes.map((n) => [n.id, { x: n.position.x - minX + pad, y: n.position.y - minY + pad }]));

    const edgeSvg = data.edges
      // Shared authorship is a focus-only overlay on screen; keep the export clean.
      .filter((e) => e.type !== 'co_author')
      .map((e) => {
        const s = pos.get(e.source);
        const t = pos.get(e.target);
        if (!s || !t) return '';
        const cites = e.type === 'citation';
        // The same arcs as on screen: citations start at the cited paper.
        const { d } = curveFor(e.type, cites ? t : s, cites ? s : t, k);
        const color = cites ? INK : ACCENT;
        const dash = cites ? 'none' : '5 5';
        return `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="${dash}" opacity="${cites ? 0.4 : 0.5}"/>`;
      })
      .join('');

    const nodeSvg = nodes
      .map((n) => {
        const c = pos.get(n.id);
        if (!c) return '';
        const fill = nodeColor(n.data, heatmapMode, maxCitations, yearRange);
        const r = n.data.radius;
        const label = n.data.label.replace(/[<&>]/g, '');
        // Offset shadow first, then the node, matching the on-screen treatment.
        return `<g><circle cx="${c.x + 4}" cy="${c.y + 4}" r="${r}" fill="#000000"/><circle cx="${c.x}" cy="${c.y}" r="${r}" fill="${fill}" stroke="#000000" stroke-width="2"/><text x="${c.x}" y="${c.y + r + 18}" text-anchor="middle" fill="#000000" stroke="#FFFFFF" stroke-width="4" paint-order="stroke" font-family="sans-serif" font-size="12" font-weight="800">${label}</text></g>`;
      })
      .join('');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#FFFFFF"/>${edgeSvg}${nodeSvg}</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'thesismaps-graph.svg';
    a.click();
    URL.revokeObjectURL(url);
  }, [nodes, data.edges, heatmapMode, maxCitations, yearRange, k]);

  const rowsOf = (kind: RelationKind, rel: NonNullable<typeof selectedRelations>): Related[] =>
    kind === 'buildsOn' ? rel.buildsOn : kind === 'builtOnBy' ? rel.builtOnBy : kind === 'similar' ? rel.similar : rel.coAuthors;

  return (
    // Column: [canvas][axis][story]. The axis lives outside the pane so it never
    // fights the legend or minimap.
    <div className="flex flex-col w-full h-full bg-graph-bg overflow-hidden">
      <div ref={containerRef} className="relative flex-1 min-h-0 overflow-hidden">
        {bounds.w > 0 ? (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={handleNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={onNodeClick}
            onNodeMouseEnter={onNodeMouseEnter}
            onNodeMouseLeave={onNodeMouseLeave}
            onNodeDragStart={closeNow}
            onMoveStart={closeNow}
            // Only an actual pan or zoom counts (a plain click on the pane also
            // starts a "move"); programmatic fits carry no event.
            onMove={(e) => {
              if (e) userMoved.current = true;
            }}
            onPaneClick={clearSelection}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            // Position refers to the node's centre, which is what the force
            // simulation produces and what makes centre-to-centre edges line up.
            nodeOrigin={[0.5, 0.5]}
            // The layout is centred on 0,0 at screen size, so this is already
            // roughly right before the first fit lands.
            defaultViewport={{ x: bounds.w / 2, y: bounds.h / 2, zoom: 1 }}
            // No `fitView` prop: it fires before nodes are measured. The effect above
            // fits once they exist. minZoom is generous so a wide timeline layout can
            // zoom out far enough to be readable.
            minZoom={0.05}
            maxZoom={2}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#D1D5DB" gap={20} size={1} />
            <LabelLayer nodes={nodes} />
            {showMinimap ? (
              <MiniMap
                style={{ background: '#FFFFFF', border: '2px solid #000000', width: 180, height: bounds.h < 640 ? 100 : 130, marginRight: selectedPaper ? PANEL_W + 15 : 15 }}
                maskColor="rgba(0,0,0,0.1)"
                nodeColor={(n) =>
                  nodeColor((n.data as PaperNodeData) ?? ({} as PaperNodeData), heatmapMode, maxCitations, yearRange)
                }
              />
            ) : null}
          </ReactFlow>
        ) : null}

        <GraphControls
          onZoomIn={() => {
            userMoved.current = true;
            void zoomIn();
          }}
          onZoomOut={() => {
            userMoved.current = true;
            void zoomOut();
          }}
          onFitView={() => fit(300)}
          showMinimap={showMinimap}
          onToggleMinimap={onToggleMinimap}
          heatmapMode={heatmapMode}
          onHeatmapChange={onHeatmapChange}
          sizeMode={sizeMode}
          onSizeModeChange={setSizeMode}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onExport={handleExport}
          rightInset={selectedPaper ? PANEL_W : 0}
        />

        {/* Hover card — an HTML overlay so the pointer can move into it. */}
        {hoverNode && hoverData && hoverRelations && !(selectedPaper && hoveredId === selectedId) ? (
          <HoverLayer
            node={hoverNode}
            bounds={cardBounds}
            topInset={56}
            paper={{
              label: labelOf(hoverNode.id),
              title: hoverData.paper.title,
              byline: byline(hoverData.paper.authors),
              year: hoverData.paper.year || null,
              citations: hoverData.paper.citationCount || 0,
              url: hoverData.paper.url,
            }}
            role={hoverRelations.role}
            relations={hoverRelations}
            labelOf={labelOf}
            onEnter={cancelClose}
            onLeave={onLeaveSurface}
            onPeek={setPeek}
            onPick={select}
            footer={<p className="text-[10px] font-sans font-black uppercase tracking-widest text-black/45">Click the paper to pin this view</p>}
          />
        ) : null}

        {/* Legend — reflects what size, colour and line style currently encode. */}
        <GraphLegend
          sizeMode={sizeMode}
          heatmapMode={heatmapMode}
          yearRange={yearRange}
          reserveRight={CONTROLS_CLEAR + (selectedPaper ? PANEL_W : 0)}
        />

        {/* Node detail panel */}
        <AnimatePresence>
          {selectedPaper && selectedRelations ? (
            <motion.aside
              key="node-panel"
              data-tour="graph-panel"
              initial={{ x: PANEL_W, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: PANEL_W, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="absolute top-0 right-0 h-full bg-white border-l-2 border-black overflow-y-auto z-20"
              style={{ width: PANEL_W }}
              aria-label="Paper details"
            >
              <div className="p-5">
                <div className="flex items-start justify-between gap-2 mb-4">
                  <h2 className="font-serif text-xl font-black text-black leading-snug flex-1 uppercase tracking-tight">
                    {selectedPaper.title}
                  </h2>
                  <button
                    onClick={clearSelection}
                    aria-label="Close panel"
                    className="p-1 border-2 border-black hover:bg-black hover:text-white text-black transition-colors flex-shrink-0"
                  >
                    <X size={16} strokeWidth={2} />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 mb-4">
                  <Badge variant="muted">{selectedPaper.year || '—'}</Badge>
                  <Badge variant="muted">{selectedPaper.citationCount.toLocaleString()} citations</Badge>
                  {selectedPaper.openAccess ? <Badge variant="success">Open Access</Badge> : null}
                </div>

                <p className="text-xs text-text-muted font-sans mb-3">
                  {selectedPaper.authors.slice(0, 4).map((a) => a.name).join(', ')}
                </p>

                {/* Role in this map: derived from the citation links, so it says
                    something about the library rather than the paper in general. */}
                <div className="mb-4 border-2 border-black p-2.5">
                  <p className="text-[10px] font-sans font-black uppercase tracking-[0.18em] text-black">
                    {ROLE_LABEL[selectedRelations.role]}
                    <span className="text-black/40"> · in this map</span>
                  </p>
                  <p className="mt-1 text-[11px] font-sans text-black/60 leading-snug">{ROLE_HINT[selectedRelations.role]}</p>
                </div>

                {/* Relation filter: read lineage, meaning and authorship one at a time. */}
                <div className="mb-3" role="group" aria-label="Show relationships" data-tour="graph-relations">
                  <div className="flex flex-wrap gap-1.5">
                    {RELATION_KINDS.map((k) => {
                      const count = rowsOf(k, selectedRelations).length;
                      const on = kinds.has(k);
                      return (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={on}
                          disabled={count === 0}
                          onClick={() => toggleKind(k)}
                          className={[
                            'h-7 px-2 border-2 border-black text-[9px] font-sans font-black uppercase tracking-widest transition-colors duration-150 disabled:opacity-30 disabled:cursor-not-allowed',
                            on ? 'bg-black text-white' : 'bg-white text-black hover:bg-black/5',
                          ].join(' ')}
                        >
                          {RELATION_LABEL[k]} {count}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 mb-4">
                  {RELATION_KINDS.filter((k) => kinds.has(k)).map((k) => {
                    const rows = rowsOf(k, selectedRelations);
                    if (rows.length === 0) return null;
                    return (
                      <section key={k} aria-label={RELATION_LABEL[k]}>
                        <h3 className="text-[10px] font-sans font-black uppercase tracking-[0.18em] text-black/50 mb-1">
                          {RELATION_LABEL[k]}
                        </h3>
                        <ul>
                          {rows.map((r) => (
                            <li key={r.edgeId}>
                              <button
                                type="button"
                                onMouseEnter={() => setPeek(new Set([r.id]))}
                                onMouseLeave={() => setPeek(null)}
                                onFocus={() => setPeek(new Set([r.id]))}
                                onBlur={() => setPeek(null)}
                                onClick={() => select(r.id)}
                                className="w-full flex items-baseline justify-between gap-3 px-1.5 -mx-1.5 py-0.5 text-left text-[12px] font-sans font-bold text-black hover:bg-black hover:text-white focus-visible:bg-black focus-visible:text-white outline-none transition-colors duration-150"
                              >
                                <span className="truncate">{labelOf(r.id)}</span>
                                <span className="shrink-0 text-[10px] font-semibold opacity-60">
                                  {k === 'similar' && r.score != null
                                    ? `${Math.round(r.score * 100)}%`
                                    : k === 'coAuthor' && r.names?.length
                                      ? r.names.length > 1
                                        ? `${r.names[0]} +${r.names.length - 1}`
                                        : r.names[0]
                                      : ''}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                  {RELATION_KINDS.every((k) => rowsOf(k, selectedRelations).length === 0) ? (
                    <p className="text-[11px] font-sans text-black/50 leading-snug">
                      No links to the other papers in this map yet. Save related work to connect it.
                    </p>
                  ) : null}
                </div>

                {selectedPaper.abstract ? (
                  <p className="text-xs text-black font-sans leading-relaxed line-clamp-6 mb-4">{selectedPaper.abstract}</p>
                ) : null}

                {selectedPaper.url ? (
                  <a
                    href={selectedPaper.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full h-10 border-2 border-black bg-black text-white font-sans font-black text-[10px] uppercase tracking-widest hover:bg-accent transition-colors"
                  >
                    <ExternalLink size={14} strokeWidth={2} /> Open Source
                  </a>
                ) : null}

                {/* Papers close in meaning *within* the library are already the
                    "Close in meaning" relation above; this looks outside it. */}
                {projectId ? (
                  <div data-tour="graph-better">
                    <BetterWork key={selectedPaper.id} projectId={projectId} paperId={selectedPaper.id} onSaved={onLibraryChange} />
                  </div>
                ) : null}
              </div>
            </motion.aside>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Axis strip. Crossing it keeps the focus, so the cursor can reach the story below. */}
      <div
        data-tour="graph-axis"
        className="relative z-20 shrink-0 h-10 bg-white"
        onMouseEnter={cancelClose}
        onMouseLeave={onLeaveSurface}
      >
        {timelineOn ? (
          <AxisStrip yearScale={yearScale} width={bounds.w} activeYear={storyFocus?.year || null} />
        ) : (
          <p className="px-5 pt-3 text-[10px] font-sans font-black uppercase tracking-[0.2em] text-black/45">
            Closer together = more related
          </p>
        )}
      </div>

      <InsightStrip
        focus={storyFocus}
        summary={summary}
        labelOf={labelOf}
        onPeek={setPeek}
        onPick={select}
        collapsed={storyCollapsed}
        onToggle={() => setStoryCollapsed((v) => !v)}
        partial={Boolean(meta?.partial)}
        onRetry={onRetry}
        onEnter={cancelClose}
        onLeave={onLeaveSurface}
      />
    </div>
  );
}
