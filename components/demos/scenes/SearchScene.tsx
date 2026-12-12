import React from 'react';
import { BookmarkPlus, Check, Search } from 'lucide-react';
import { Eyebrow, Pointer, SceneFrame, Tag, Typed, at, body } from '../kit';

/**
 * Search and save (18s). Mirrors app/(app)/search: scope tabs, the search bar,
 * result cards with their source and a Save button. The query types in, the
 * sources report back, three cards arrive, the pointer saves one.
 */

const SOURCES = ['arXiv', 'Semantic Scholar', 'OpenAlex', 'CrossRef', 'PubMed', 'CORE', 'Europe PMC', 'DOAJ'];

const RESULTS = [
  { title: 'Attention Is All You Need', by: 'Vaswani, Shazeer, Parmar +5 more', year: 2017, cites: '112K', source: 'arXiv', at: 48 },
  { title: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding', by: 'Devlin, Chang, Lee +1 more', year: 2019, cites: '88K', source: 'Semantic Scholar', at: 52, save: true },
  { title: 'Language Models are Few-Shot Learners', by: 'Brown, Mann, Ryder +5 more', year: 2020, cites: '42K', source: 'OpenAlex', at: 56 },
];

export default function SearchScene() {
  return (
    <>
      <SceneFrame label="Search">
        <div className="absolute inset-x-6 top-4">
          <div className="flex w-fit border-2 border-black">
            <span className="h-7 px-3 flex items-center bg-black text-white text-[9px] font-sans font-black uppercase tracking-widest">External Sources</span>
            <span className="h-7 px-3 flex items-center border-l-2 border-black text-[9px] font-sans font-black uppercase tracking-widest text-black">My Library</span>
          </div>

          <div className="mt-[10px] flex gap-2">
            <div className="relative flex-1 h-11 border-2 border-black flex items-center gap-3 px-4">
              <Search size={17} strokeWidth={2} aria-hidden />
              <Typed text="attention in NLP" from={6} to={24} className="text-[14px] font-sans text-black" />
              <span className="d-blink w-[1.5px] h-[18px] -ml-2 bg-black" aria-hidden />
            </div>
            <div className="relative w-[92px] h-11 shrink-0 bg-black text-white text-[10px] font-sans font-black uppercase tracking-widest flex items-center justify-center">
              Search
              <span className="d-fade absolute inset-0" style={at(26, 0.2)}>
                <span className="d-off absolute inset-0 bg-accent flex items-center justify-center" style={at(34, 0.3)}>
                  Search
                </span>
              </span>
            </div>
          </div>

          <div className="d-fade mt-4 flex items-center gap-1.5" style={at(28, 0.3)}>
            <Eyebrow className="mr-1.5">Sources</Eyebrow>
            {SOURCES.map((s, i) => (
              <span key={s} className="relative h-5 px-2 border border-black flex items-center gap-1 text-[9px] font-sans font-bold text-black whitespace-nowrap">
                <Check size={9} strokeWidth={3.5} className="text-accent" aria-hidden />
                {s}
                <span className="d-off absolute -inset-px bg-white border border-black/20 flex items-center pl-[21px] text-black/35" style={at(31 + i * 1.6, 0.25)}>
                  {s}
                </span>
              </span>
            ))}
          </div>

          <Eyebrow className="mt-5">
            <span style={at(46)} className="d-up inline-block">Repository Results (50)</span>
          </Eyebrow>

          <ul className="mt-2 space-y-2">
            {RESULTS.map((r) => (
              <li key={r.title} className="d-up relative h-16 border-2 border-black px-3 flex items-center gap-3" style={at(r.at)}>
                <div className="min-w-0 flex-1">
                  <p className="font-sans font-semibold text-[13.5px] leading-tight text-black truncate">{r.title}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-[11px] font-sans text-black/55 whitespace-nowrap">
                    {r.by} · <span className="font-bold text-black">{r.year}</span> · {r.cites} citations
                    {r.save ? (
                      <span className="d-fade" style={at(78, 0.4)}>
                        <Tag tone="accent">In your library</Tag>
                      </span>
                    ) : null}
                  </p>
                </div>
                <span className="shrink-0 h-5 px-2 border border-black text-[9px] font-sans font-black uppercase tracking-wider flex items-center">{r.source}</span>
                <span className="relative shrink-0 w-[76px] h-7 border-2 border-black flex items-center justify-center gap-1 text-[10px] font-sans font-black uppercase tracking-wider text-black">
                  <BookmarkPlus size={12} strokeWidth={2.2} aria-hidden /> Save
                  {r.save ? (
                    <span className="d-pop absolute -inset-[2px] bg-accent border-2 border-accent text-white flex items-center justify-center gap-1" style={at(74, 0.3)}>
                      <Check size={12} strokeWidth={3} aria-hidden /> Saved
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </SceneFrame>
      <Pointer from={body(560, 330)} moves={[{ at: 60, len: 1.5, to: body(728, 276) }, { at: 80, len: 1, to: body(700, 345) }]} presses={[73]} showAt={60} hideAt={90} />
    </>
  );
}
