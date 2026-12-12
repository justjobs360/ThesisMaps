import { notFound } from 'next/navigation';
import { FixtureClient } from './FixtureClient';

/**
 * Dev-only harness: the real KnowledgeGraph on the homepage's sample papers, with
 * no sign-in. `?n=60` adds synthetic papers (density), `?noyear=3` adds papers with
 * no year (the "No year" lane), `?nodata=1` shows the empty state. It 404s anywhere
 * but `next dev`, so it never ships.
 */
export default function GraphFixturePage({ searchParams }: { searchParams: { n?: string; noyear?: string; nodata?: string } }) {
  if (process.env.NODE_ENV !== 'development') notFound();
  return (
    <FixtureClient
      n={Math.max(0, parseInt(searchParams.n ?? '0', 10) || 0)}
      noYear={Math.max(0, parseInt(searchParams.noyear ?? '0', 10) || 0)}
      noData={searchParams.nodata === '1'}
    />
  );
}
