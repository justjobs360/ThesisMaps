import { notFound } from 'next/navigation';
import { TourFixtureClient } from './TourFixtureClient';

/**
 * Dev-only harness: the real sidebar, top bar, tour and demo dialog around the
 * fixture graph, with no sign-in. Steps that would navigate to app routes stay
 * put (`disableNavigation`). `?nodata=1` mounts an empty library. It 404s anywhere
 * but `next dev`, so it never ships.
 */
export default function TourFixturePage({ searchParams }: { searchParams: { nodata?: string } }) {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <TourFixtureClient noData={searchParams.nodata === '1'} />;
}
