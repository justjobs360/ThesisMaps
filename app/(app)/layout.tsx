import type { Metadata } from 'next';
import { SidebarProvider } from '@/context/SidebarContext';
import { ProjectProvider } from '@/context/ProjectContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { AppFooter } from '@/components/layout/AppFooter';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { TourProvider } from '@/components/tour/Tour';
import { DemosProvider } from '@/components/demos/DemosProvider';

// Applies to every /(app) route — keep the authenticated workspace out of search indexes.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <ProjectProvider>
      <SidebarProvider>
      {/* DemosProvider sits outside TourProvider so the tour's last step can open it. */}
      <DemosProvider>
      <TourProvider>
        <div className="min-h-screen bg-white">
          <Sidebar />
          <Topbar />
          <main className="lg:pl-[220px] pt-[64px] min-h-screen flex flex-col">
            <div className="max-w-6xl w-full mx-auto p-6 md:p-12 flex-1 min-h-[calc(100vh-136px)]">
              {children}
            </div>
            <div className="w-full">
              <AppFooter />
            </div>
          </main>
        </div>
      </TourProvider>
      </DemosProvider>
      </SidebarProvider>
      </ProjectProvider>
    </AuthGuard>
  );
}
