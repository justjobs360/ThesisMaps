import React from 'react';
import { GripVertical, Plus } from 'lucide-react';
import { Eyebrow, Pointer, SceneFrame, at, body } from '../kit';

/**
 * Build your outline (18s). Mirrors the Outline Builder: the Project Blueprint
 * list on the left, the active section on the right with its coverage badge, the
 * linked evidence and the "Assign from library" list. Pick a chapter, add three
 * papers from the library, watch the evidence list and coverage fill.
 *
 * Every row sits in a fixed slot, so adding a paper never shifts anything.
 */

const CHAPTERS = ['Introduction', 'Literature Review', 'Methodology', 'Results'];
const PICKED = 1;

const PAPERS = [
  { title: 'Attention Is All You Need', year: 2017, who: 'Vaswani' },
  { title: 'BERT: Pre-training of Deep Bidirectional Transformers', year: 2019, who: 'Devlin' },
  { title: 'Language Models are Few-Shot Learners', year: 2020, who: 'Brown' },
];
/** Percent of the loop each paper is added at, and the coverage it brings. */
const ADD_AT = [44, 54, 64];
const COVERAGE = [
  { at: 30, value: 8, text: 'text-danger border-danger' },
  { at: 46, value: 34, text: 'text-warning border-warning' },
  { at: 56, value: 61, text: 'text-warning border-warning' },
  { at: 66, value: 86, text: 'text-success border-success' },
];

const MAIN_X = 240;
const rowTop = (i: number) => 44 + i * 44;
const libTop = (i: number) => 292 + i * 38;
const evidenceTop = (i: number) => 112 + i * 48;

export default function OutlineScene() {
  return (
    <>
      <SceneFrame label="Outline builder">
        {/* Blueprint */}
        <aside className="absolute left-0 top-0 bottom-0 w-[240px] border-r-2 border-black bg-white">
          <div className="h-9 px-4 bg-black flex items-center">
            <p className="text-[10px] font-sans font-black uppercase tracking-[0.2em] text-white">Project Blueprint</p>
          </div>
          {CHAPTERS.map((c, i) => (
            <div key={c} className="d-up absolute left-3 right-3 h-10" style={{ ...at(3 + i * 4, 0.4), top: rowTop(i) }}>
              <div className="h-full border-2 border-black flex items-center gap-2 px-3 text-black">
                <GripVertical size={14} strokeWidth={2} className="text-black/30 shrink-0" aria-hidden />
                <span className="flex-1 truncate text-[11px] font-sans font-black uppercase tracking-tight">{c}</span>
              </div>
              {i === PICKED ? (
                <div className="d-fade absolute inset-0 border-2 border-black bg-black text-white flex items-center gap-2 px-3" style={at(29, 0.2)}>
                  <GripVertical size={14} strokeWidth={2} className="text-white/60 shrink-0" aria-hidden />
                  <span className="flex-1 truncate text-[11px] font-sans font-black uppercase tracking-tight">{c}</span>
                  <span className="d-fade h-5 min-w-[22px] px-1.5 flex items-center justify-center border-2 border-white text-[10px] font-black relative" style={at(ADD_AT[0]! + 2, 0.2)}>
                    <CountSwap />
                  </span>
                </div>
              ) : null}
            </div>
          ))}
          <div className="absolute inset-x-0 bottom-0 h-[84px] border-t-2 border-black px-4 pt-3">
            <div className="h-10 border-2 border-black px-3 flex items-center text-[10px] font-sans font-bold uppercase tracking-tighter text-black/25">NEW SECTION...</div>
          </div>
        </aside>

        {/* Main */}
        <main className="absolute top-0 bottom-0 right-0" style={{ left: MAIN_X }}>
          <div className="d-off absolute inset-0 flex items-center justify-center" style={at(29, 0.2)}>
            <div className="text-center max-w-[260px]">
              <p className="text-[10px] font-sans font-black uppercase tracking-[0.2em] text-black">Structure Station Idle</p>
              <p className="mt-2 text-xs font-sans font-bold text-black/40">Select a section from the blueprint to begin synthesizing your evidence.</p>
            </div>
          </div>

          <div className="d-fade absolute inset-0" style={at(29, 0.3)}>
            <div className="h-[84px] px-6 border-b-2 border-black flex items-center justify-between">
              <div>
                <p className="text-[10px] font-sans font-black uppercase tracking-widest text-accent">Active Section</p>
                <h2 className="mt-1 font-serif text-[26px] leading-none font-black text-black tracking-tighter uppercase">{CHAPTERS[PICKED]}</h2>
              </div>
              <div className="relative w-[136px] h-7 shrink-0">
                {COVERAGE.map((c) => (
                  <span
                    key={c.at}
                    className={`d-fade absolute inset-0 bg-white border-2 flex items-center justify-center text-[10px] font-sans font-black uppercase tracking-wider ${c.text}`}
                    style={at(c.at, 0.3)}
                  >
                    {c.value}% coverage
                  </span>
                ))}
              </div>
            </div>

            <div className="absolute left-6 right-6 top-[96px]">
              <Eyebrow className="text-black/40">Linked evidence</Eyebrow>
            </div>
            <div className="absolute left-6 right-6 top-[110px] h-[3px] bg-black/10" aria-hidden>
              {COVERAGE.map((c) => (
                <div key={c.at} className="d-grow absolute inset-y-0 left-0 bg-black" style={{ ...at(c.at, 0.9), width: `${c.value}%` }} />
              ))}
            </div>

            <div className="d-off absolute left-6 right-6 top-[118px] h-[92px] border-2 border-dashed border-black/30 flex items-center justify-center" style={at(ADD_AT[0]! + 2, 0.25)}>
              <p className="text-[10px] font-sans font-bold uppercase tracking-wider text-black/40">No evidence linked yet</p>
            </div>
            {PAPERS.map((p, i) => (
              <div
                key={p.title}
                className="d-up absolute left-6 right-6 h-10 border-2 border-black bg-white px-3 flex items-center shadow-[2px_2px_0_#000]"
                style={{ ...at(ADD_AT[i]! + 2, 0.4), top: evidenceTop(i) + 6 }}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-sans font-black uppercase tracking-tight text-black">{p.title}</p>
                  <p className="text-[9.5px] font-sans font-bold uppercase tracking-tighter text-black/55">
                    {p.year} {'//'} {p.who.toUpperCase()}
                  </p>
                </div>
              </div>
            ))}

            <div className="absolute left-6 right-6" style={{ top: libTop(0) - 24 }}>
              <Eyebrow className="text-black/40">Assign from library</Eyebrow>
            </div>
            <p className="d-fade absolute left-6 right-6 text-[10px] font-sans font-bold uppercase tracking-wider text-black/30" style={{ ...at(ADD_AT[2]! + 3, 0.3), top: libTop(0) + 8 }}>
              Save papers from Search, then assign them here.
            </p>
            {PAPERS.map((p, i) => (
              <div key={p.title} className="absolute left-6 right-6 h-8" style={{ top: libTop(i) }}>
                <div className="d-off h-full border-2 border-black bg-white px-3 flex items-center justify-between gap-3" style={at(ADD_AT[i]! + 1, 0.3)}>
                  <span className="truncate text-[11px] font-sans font-bold uppercase tracking-tight text-black">{p.title}</span>
                  <Plus size={14} strokeWidth={3} className="shrink-0" aria-hidden />
                </div>
              </div>
            ))}
          </div>
        </main>
      </SceneFrame>
      <Pointer
        from={body(150, 330)}
        moves={[
          { at: 22, len: 1.3, to: body(120, rowTop(PICKED) + 20) },
          { at: 36, len: 1.4, to: body(MAIN_X + 556 - 38, libTop(0) + 16) },
          { at: ADD_AT[1]! - 6, len: 0.6, to: body(MAIN_X + 556 - 38, libTop(1) + 16) },
          { at: ADD_AT[2]! - 6, len: 0.6, to: body(MAIN_X + 556 - 38, libTop(2) + 16) },
        ]}
        presses={[28, ADD_AT[0]! - 0.8, ADD_AT[1]! - 0.8, ADD_AT[2]! - 0.8]}
        showAt={21}
        hideAt={80}
      />
    </>
  );
}

/** The chapter's paper count ticking 1, 2, 3 as papers are added. */
function CountSwap() {
  return (
    <>
      {ADD_AT.map((t, i) => (
        <span key={t} className="d-fade absolute inset-0 bg-black flex items-center justify-center" style={at(t + 2, 0.15)}>
          {i + 1}
        </span>
      ))}
    </>
  );
}
