import React from 'react';
import { byline, compactCount } from './labels';
import { ROLE_HINT, ROLE_LABEL, type NodeRole, type Related, type Relations } from './relations';

/** Names a list the way a sentence would: "A", "A and B", "A, B and C". */
export function joinWith(items: React.ReactNode[]): React.ReactNode[] {
  return items.flatMap((item, i) => (i === 0 ? [item] : [i === items.length - 1 ? ' and ' : ', ', item]));
}

/**
 * A paper's relationships told as a sentence rather than a table. Every paper
 * name is live: hover to light it on the map, click to move the story to it.
 * `compact` is the in-app bottom strip: a smaller sentence held to two lines.
 */
export function PaperStory({
  label,
  title,
  citations,
  authors,
  year,
  role,
  relations,
  labelOf,
  onPeek,
  onPick,
  pinned,
  compact = false,
}: {
  label: string;
  title: string;
  citations: number;
  authors: string[];
  year: number;
  role?: NodeRole;
  relations: Relations;
  labelOf: (id: string) => string;
  onPeek: (ids: ReadonlySet<string> | null) => void;
  onPick: (id: string) => void;
  pinned: boolean;
  compact?: boolean;
}) {
  const kind = role ?? relations.role;
  const ref = (r: Related) => (
    <button
      key={r.edgeId}
      type="button"
      onMouseEnter={() => onPeek(new Set([r.id]))}
      onMouseLeave={() => onPeek(null)}
      onFocus={() => onPeek(new Set([r.id]))}
      onBlur={() => onPeek(null)}
      onClick={() => onPick(r.id)}
      className="font-sans font-bold text-[0.8em] text-black underline decoration-accent decoration-2 underline-offset-4 hover:bg-black hover:text-white hover:no-underline focus-visible:bg-black focus-visible:text-white outline-none px-0.5"
    >
      {labelOf(r.id)}
    </button>
  );
  const { buildsOn, builtOnBy, similar, coAuthors } = relations;
  const names = Array.from(new Set(coAuthors.flatMap((r) => r.names ?? [])));
  return (
    <div className="tm-fade-up">
      <p className="text-[10px] font-sans font-black uppercase tracking-widest text-accent">
        {label} · {ROLE_LABEL[kind]}
        <span className="text-black/35"> · {compactCount(citations)} citations{pinned ? ' · pinned' : ''}</span>
      </p>
      <p
        className={
          compact
            ? 'mt-1 font-serif text-[15px] leading-[1.3] tracking-tight text-black max-w-[90ch] line-clamp-2'
            : 'mt-1 font-serif text-[clamp(1.2rem,1.9vw,1.6rem)] leading-[1.25] tracking-tight text-black max-w-[60ch]'
        }
      >
        <span className="italic">{title}</span>{' '}
        {buildsOn.length ? <>builds on {joinWith(buildsOn.map(ref))}. </> : <>cites nothing else in this map. </>}
        {builtOnBy.length ? <>{joinWith(builtOnBy.map(ref))} {builtOnBy.length === 1 ? 'builds' : 'build'} on it. </> : <>Nothing here builds on it yet. </>}
        {similar.length ? <>Closest in meaning: {joinWith(similar.map(ref))}. </> : null}
        {coAuthors.length ? <>Shares {names.length === 1 ? names[0] : 'authors'} with {joinWith(coAuthors.map(ref))}.</> : null}
      </p>
      {compact ? null : (
        <p className="mt-1.5 text-[11px] font-sans text-black/45">{byline(authors)} · {year} · {ROLE_HINT[kind]}</p>
      )}
    </div>
  );
}
