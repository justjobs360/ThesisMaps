'use client';

import { useMemo, useState } from 'react';
import { ReactFlowProvider } from 'reactflow';
import { Network } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { KnowledgeGraph } from '@/components/graph/KnowledgeGraph';
import { EDGES, NODES } from '@/components/marketing/GraphPreview';
import { coAuthorPairs } from '@/components/graph/shared/relations';
import type { GraphData, GraphEdge, GraphNode, HeatmapMode } from '@/types/graph';
import type { Paper } from '@/types/paper';

const SURNAMES = ['Zhang', 'Kumar', 'Garcia', 'Nguyen', 'Smith', 'Ivanov', 'Okafor', 'Rossi', 'Tanaka', 'Haddad', 'Berg', 'Silva'];
const GIVEN = ['Wei', 'Anil', 'Maria', 'Linh', 'John', 'Olga', 'Chidi', 'Luca', 'Aiko', 'Sami', 'Eva', 'Rui'];

/** Small seeded PRNG so a given `?n=` always draws the same library. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function toPaper(id: string, title: string, authors: string[], year: number, citations: number): Paper {
  return {
    id,
    title,
    authors: authors.map((name) => ({ name })),
    year,
    citationCount: citations,
    referenceCount: 0,
    openAccess: false,
    fieldsOfStudy: [],
    source: 'semantic_scholar',
    abstract: 'Sample abstract for the dev fixture.',
  };
}

/** The 12 homepage papers, plus `extra` synthetic ones (and `noYear` of them with no year). */
export function buildFixture(extra: number, noYear: number): GraphData {
  const nodes: GraphNode[] = NODES.map((n) => ({
    id: n.id,
    type: n.seed ? 'seed' : 'cited',
    paper: toPaper(n.id, n.title, n.authors, n.year, n.citations),
  }));
  const edges: GraphEdge[] = EDGES.filter((e) => e.type !== 'co_author').map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    type: e.type,
    weight: e.weight,
  }));

  const rand = rng(extra * 31 + noYear);
  const total = extra > NODES.length ? extra - NODES.length : 0;
  for (let i = 0; i < total + noYear; i++) {
    const id = `syn-${i}`;
    const hasYear = i < total;
    const year = hasYear ? 2012 + Math.floor(rand() * 14) : 0;
    const citations = Math.floor(Math.pow(rand(), 3) * 30000);
    const authors = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => {
      const j = Math.floor(rand() * SURNAMES.length);
      return `${GIVEN[j]} ${SURNAMES[j]}`;
    });
    nodes.push({ id, type: 'cited', paper: toPaper(id, `Synthetic paper ${i + 1} on a plausible topic`, authors, year, citations) });
    // Cite one or two older papers.
    const older = nodes.filter((n) => n.id !== id && n.paper.year > 0 && (!year || n.paper.year <= year));
    for (let c = 0; c < 1 + Math.floor(rand() * 2) && older.length; c++) {
      const target = older[Math.floor(rand() * older.length)]!;
      edges.push({ id: `c-${id}-${target.id}-${c}`, source: id, target: target.id, type: 'citation' });
    }
    if (rand() < 0.18) {
      const other = nodes[Math.floor(rand() * (nodes.length - 1))]!;
      edges.push({ id: `s-${id}-${other.id}`, source: id, target: other.id, type: 'semantic_similarity', weight: 0.55 + rand() * 0.4 });
    }
  }

  // Shared authorship, computed exactly as the app computes it.
  for (const { a, b, names } of coAuthorPairs(nodes.map((n) => ({ id: n.id, authors: n.paper.authors.map((x) => x.name) })))) {
    edges.push({ id: `a-${a}-${b}`, source: a, target: b, type: 'co_author', names });
  }
  return { nodes, edges };
}

export function FixtureClient({ n, noYear, noData }: { n: number; noYear: number; noData: boolean }) {
  const data = useMemo<GraphData>(() => (noData ? { nodes: [], edges: [] } : buildFixture(n, noYear)), [n, noYear, noData]);
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>('year');
  const [showMinimap, setShowMinimap] = useState(true);
  const [meta, setMeta] = useState(false);

  return (
    <div>
      {/* Stands in for the app topbar (64px). */}
      <header className="h-16 border-b-2 border-black bg-white flex items-center px-6 text-[10px] font-sans font-black uppercase tracking-[0.2em]">
        Graph fixture · dev only
        <button type="button" className="ml-auto underline" onClick={() => setMeta((v) => !v)}>
          Toggle partial note
        </button>
      </header>
      <div className="flex flex-col h-[calc(100vh-72px)]">
        <div className="px-6 md:px-12 py-4 border-b-2 border-black bg-white flex-shrink-0">
          <PageHeader title="Knowledge Graph" subtitle="Explore citation networks and semantic connections across your library." />
        </div>
        <div className="flex-1 min-h-0" data-tour="graph-canvas" data-tour-state={data.nodes.length ? 'ready' : 'empty'}>
          {data.nodes.length === 0 ? (
            <div className="flex items-center justify-center h-full bg-graph-bg">
              <div className="text-center max-w-sm px-6">
                <Network size={48} strokeWidth={1} className="text-black/20 mx-auto mb-6" />
                <p className="text-[10px] font-sans font-black uppercase tracking-[0.2em] text-black mb-2">Graph Is Empty</p>
                <p className="text-xs font-sans text-black/40">Save papers from Search to populate your knowledge graph.</p>
              </div>
            </div>
          ) : (
            <ReactFlowProvider>
              <KnowledgeGraph
                data={data}
                showMinimap={showMinimap}
                heatmapMode={heatmapMode}
                onToggleMinimap={() => setShowMinimap((v) => !v)}
                onHeatmapChange={setHeatmapMode}
                meta={meta ? { edgeCounts: { citation: 0, semantic_similarity: 0, co_author: 0 }, partial: true, lookupsTried: 4, lookupsFailed: 2 } : null}
                onRetry={() => setMeta(false)}
              />
            </ReactFlowProvider>
          )}
        </div>
      </div>
    </div>
  );
}
