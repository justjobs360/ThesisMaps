import React from 'react';
import { Sparkles } from 'lucide-react';
import { Eyebrow, Pointer, SceneFrame, Tag, at, body } from '../kit';

/**
 * Find the gaps (16s). Mirrors the Research Gaps page: "Analyze my library", the
 * Topic Clusters grid (name, gap density bar, keywords, saved sources) with the
 * thinnest cluster marked "Opportunity Detected", then its deep-dive dialog.
 * The clusters are sample data.
 */

const CLUSTERS = [
  { name: 'Transformer architectures', density: 22, keywords: ['attention', 'encoder'], sources: 6 },
  { name: 'Pre-training methods', density: 31, keywords: ['masked LM', 'BERT'], sources: 5 },
  { name: 'Instruction tuning', density: 47, keywords: ['RLHF', 'alignment'], sources: 4 },
  { name: 'Low-resource NLP', density: 86, keywords: ['multilingual', 'transfer'], sources: 2, gap: true },
];
const CARD_AT = [22, 26, 30, 34];
const GAP = 3;

const CARD_W = 366;
const CARD_H = 142;
const cardPos = (i: number) => ({ left: 24 + (i % 2) * (CARD_W + 16), top: 96 + Math.floor(i / 2) * (CARD_H + 12) });

export default function GapsScene() {
  const g = cardPos(GAP);
  return (
    <>
      <SceneFrame label="Research gaps">
        <div className="absolute left-6 right-6 top-4 flex items-start justify-between">
          <div>
            <h2 className="font-serif text-[24px] leading-none text-black">Research Gaps</h2>
            <p className="mt-1.5 text-[12px] font-sans text-black/55">Analysis of your saved library to surface under-researched topics.</p>
          </div>
          <div className="relative h-9 w-[168px] shrink-0 bg-black text-white text-[11px] font-sans font-bold uppercase tracking-wider flex items-center justify-center">
            Analyze my library
            <span className="d-fade absolute inset-0" style={at(6, 0.2)}>
              <span className="d-off absolute inset-0 bg-accent flex items-center justify-center" style={at(20, 0.2)}>Analyzing…</span>
            </span>
          </div>
        </div>

        <div className="d-fade absolute left-6 top-[72px]" style={at(21, 0.3)}>
          <h3 className="text-[11px] font-sans font-black uppercase tracking-[0.2em] text-black">Topic Clusters</h3>
        </div>

        {/* While it works */}
        <div className="d-fade absolute left-6 top-[100px] right-6" style={at(8, 0.3)}>
          <div className="d-off" style={at(20, 0.2)}>
            <p className="text-[12px] font-sans font-bold uppercase tracking-widest text-black">
              Analyzing your library<span className="d-blink">…</span>
            </p>
            <div className="mt-4 grid grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-[116px] border-2 border-black p-4">
                  <div className="h-3 w-1/2 bg-black/10" />
                  <div className="mt-4 h-3 w-full bg-black/10" />
                  <div className="mt-3 h-3 w-3/4 bg-black/10" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {CLUSTERS.map((c, i) => {
          const pos = cardPos(i);
          const isGap = !!c.gap;
          return (
            <article
              key={c.name}
              className="d-up absolute bg-white border-2 border-black p-4"
              style={{ ...at(CARD_AT[i]!, 0.4), width: CARD_W, height: CARD_H, ...pos }}
            >
              {isGap ? (
                <span className="d-fade absolute -top-px -right-px" style={at(52, 0.3)}>
                  <span className="block bg-accent text-white px-2 py-0.5 text-[10px] font-black uppercase tracking-tighter">Opportunity Detected</span>
                </span>
              ) : null}
              <h4 className="font-serif text-[15px] font-black leading-tight text-black uppercase">{c.name}</h4>
              <div className="mt-3 flex items-center justify-between text-[10px] font-sans font-bold uppercase tracking-wide text-black">
                <span>Gap density</span>
                <span className="text-accent">{c.density}%</span>
              </div>
              <div className="mt-1 h-3.5 border-2 border-black p-0.5">
                <div className="h-full" style={{ width: `${c.density}%` }}>
                  <div className={`d-grow h-full ${isGap ? 'bg-accent' : 'bg-black'}`} style={at(CARD_AT[i]! + 4, 1)} />
                </div>
              </div>
              <div className="mt-3 flex gap-1.5">
                {c.keywords.map((k) => (
                  <span key={k} className="h-5 px-2 border border-black flex items-center text-[9px] font-sans font-bold uppercase text-black">{k}</span>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <p className="text-[10px] font-sans font-bold uppercase tracking-tight italic text-black/60">{c.sources} saved sources</p>
                <span className="flex items-center gap-1 text-[9px] font-sans font-black uppercase tracking-widest text-accent">
                  <Sparkles size={10} strokeWidth={2.5} aria-hidden /> Deep dive
                </span>
              </div>
              {isGap ? (
                <span className="d-fade absolute -inset-[2px] border-[3px] border-accent pointer-events-none" style={at(52, 0.3)} />
              ) : null}
            </article>
          );
        })}

        {/* Deep dive */}
        <div className="d-fade absolute inset-0 bg-black/45 z-30" style={at(72, 0.3)} />
        <div className="d-up absolute z-30 left-1/2 top-[52px] -ml-[230px] w-[460px] bg-white border-2 border-black shadow-impact p-5" style={at(73, 0.4)}>
          <p className="font-serif text-[18px] leading-tight text-black">Low-resource NLP</p>
          <p className="mt-0.5 text-[10px] font-sans font-bold uppercase tracking-wider text-black/45">2 papers · 86% gap density</p>
          <p className="mt-3 text-[12px] font-sans leading-relaxed text-black">Your library is deep on English-language models and thin on how they transfer to languages with little data.</p>
          <p className="mt-3 text-[9px] font-sans font-black uppercase tracking-[0.2em] text-black/50">Identified gaps</p>
          <ul className="mt-1.5 space-y-1.5 text-[12px] font-sans text-black">
            <li className="flex gap-2"><span className="font-black">1.</span>No saved paper evaluates reasoning outside English.</li>
            <li className="flex gap-2"><span className="font-black">2.</span>Only two sources cover transfer to low-resource settings.</li>
          </ul>
          <p className="mt-3 text-[9px] font-sans font-black uppercase tracking-[0.2em] text-black/50">Open questions</p>
          <ul className="mt-1.5 text-[12px] font-sans text-black">
            <li className="flex gap-2"><span className="font-black text-accent">1.</span>Does instruction tuning transfer without target-language data?</li>
          </ul>
        </div>
      </SceneFrame>
      <Pointer
        from={body(640, 320)}
        moves={[
          { at: 2, len: 1.2, to: body(688, 34) },
          { at: 60, len: 1.5, to: body(g.left + CARD_W - 70, g.top + CARD_H - 30) },
        ]}
        presses={[4.6, 69.5]}
        showAt={1}
        hideAt={78}
      />
    </>
  );
}
