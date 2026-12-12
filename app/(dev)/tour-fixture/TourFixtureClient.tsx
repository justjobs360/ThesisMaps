'use client';

import { useMemo, useState } from 'react';
import { ReactFlowProvider } from 'reactflow';
import { Network } from 'lucide-react';
import { SidebarProvider } from '@/context/SidebarContext';
import { ProjectProvider } from '@/context/ProjectContext';
import { DemosProvider } from '@/components/demos/DemosProvider';
import { TourProvider, useTour } from '@/components/tour/Tour';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { PageHeader } from '@/components/layout/PageHeader';
import { KnowledgeGraph } from '@/components/graph/KnowledgeGraph';
import { buildFixture } from '../graph-fixture/FixtureClient';
import type { GraphData, HeatmapMode } from '@/types/graph';

function StartBar() {
  const { start, active } = useTour();
  return (
    <div className="h-10 shrink-0 border-b-2 border-black bg-white flex items-center px-6 gap-4 text-[10px] font-sans font-black uppercase tracking-[0.2em]">
      Tour fixture · dev only
      <button type="button" onClick={start} disabled={active} className="h-7 px-3 bg-black text-white disabled:opacity-40">
        Start tour
      </button>
    </div>
  );
}

export function TourFixtureClient({ noData }: { noData: boolean }) {
  const data = useMemo<GraphData>(() => (noData ? { nodes: [], edges: [] } : buildFixture(0, 0)), [noData]);
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>('year');
  const [showMinimap, setShowMinimap] = useState(true);

  return (
    <SidebarProvider>
      <ProjectProvider>
        <DemosProvider>
          <TourProvider disableNavigation>
            <div className="min-h-screen bg-white">
              <Sidebar />
              <Topbar />
              <main className="lg:pl-[220px] pt-[64px] h-screen flex flex-col">
                <StartBar />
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
                        // Only enables the "Better or newer work" panel; nothing is requested until its button is pressed.
                        projectId="tour-fixture"
                      />
                    </ReactFlowProvider>
                  )}
                </div>
              </main>
            </div>
          </TourProvider>
        </DemosProvider>
      </ProjectProvider>
    </SidebarProvider>
  );
}
