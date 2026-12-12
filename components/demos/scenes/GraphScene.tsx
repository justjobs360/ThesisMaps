'use client';

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BY_ID, EDGES, NODES, YEAR_RANGE, labelOf, lineColor } from '@/components/marketing/GraphPreview';
import { yearColor } from '@/components/graph/nodeColor';
import { sqrtRadius } from '@/components/graph/nodeSize';
import { compactCount } from '@/components/graph/shared/labels';
import { estimateLabelWidth, placeLabels } from '@/components/graph/shared/labelLayout';
import { curveFor } from '@/components/graph/shared/edgeGeometry';
import { RELATION_LABEL, ROLE_LABEL, getRelations, type Related } from '@/components/graph/shared/relations';
import { Eyebrow, Pointer, SceneFrame, Tag, at, body } from '../kit';

/**
 * Read your knowledge graph (24s). The homepage's twelve language-model papers,
 * drawn the way the app draws them: placed by year, a year axis, faint lines to
 * the work each paper builds on. Then the pointer hovers Wei 2022 (its lines
 * light up and flow from older to newer), pins it (the panel lists what it builds
 * on, what builds on it, what is close in meaning and who it shares authors with)
 * and points at a name in the story sentence.
 *
 * The sample papers, links and labels are the homepage's own (GraphPreview), and
 * the relations come from the same getRelations the app uses, so every statement
 * on screen is one the data makes.
 */

const INK = '#000000';
const ACCENT = '#0066FF';
const FONT = 'var(--font-dm-sans), system-ui, sans-serif';

/** Map area (left) and inspector (right) inside the 796x414 body, with the story strip under both. */
const MAP_W = 560;
const PAD = 26;
const MAP_H = 342;
const AXIS_Y = 308;
const K = (MAP_W - PAD - 14) / 1080;
const KY = AXIS_Y / 462;
const RK = 0.7;
const LABEL_PX = 11;

/** The homepage's layout space: a year's x, and papers' y lifted by 38. */
const yearX = (y: number) => 40 + ((y - YEAR_RANGE.min) / (YEAR_RANGE.max - YEAR_RANGE.min)) * 1000;
const MAX_CITES = Math.max(...NODES.map((n) => n.citations));

const FOCUS = 'wei';
const PEEKED = 'ouyang';
const YEARS = Array.from({ length: YEAR_RANGE.max - YEAR_RANGE.min + 1 }, (_, i) => YEAR_RANGE.min + i);

/** Loop timings, in percent. */
const T = { axis: 4, rest: 32, hover: 46, pin: 65, peek: 83 };

type P = { x: number; y: number };

const joinWith = (items: React.ReactNode[]): React.ReactNode[] =>
  items.flatMap((item, i) => (i === 0 ? [item] : [i === items.length - 1 ? ' and ' : ', ', item]));

export default function GraphScene() {
  const strip = useRef<HTMLDivElement | null>(null);
  const name = useRef<HTMLSpanElement | null>(null);
  const [nameAt, setNameAt] = useState<[number, number]>(body(240, 380));

  const rel = useMemo(() => getRelations(FOCUS, EDGES), []);
  const focus = BY_ID.get(FOCUS)!;

  const geo = useMemo(() => {
    const pos = new Map<string, P>();
    const rad = new Map<string, number>();
    for (const n of NODES) {
      pos.set(n.id, { x: (yearX(n.year) + n.jx) * K, y: (n.y - 38) * KY });
      rad.set(n.id, sqrtRadius(n.citations, MAX_CITES, 13, 44) * RK);
    }
    const spots = placeLabels(
      NODES.map((n) => ({
        id: n.id,
        x: pos.get(n.id)!.x,
        y: pos.get(n.id)!.y,
        r: rad.get(n.id)!,
        priority: n.citations,
        w: estimateLabelWidth(labelOf(n.id), LABEL_PX),
        h: LABEL_PX + 8,
      }))
    );
    // A label that would run off the left edge slides right until it fits.
    const minLeft = 2 - (PAD - 20);
    for (const n of NODES) {
      const spot = spots.get(n.id)!;
      const w = estimateLabelWidth(labelOf(n.id), LABEL_PX) * 0.8;
      const left = spot.anchor === 'middle' ? spot.x - w / 2 : spot.anchor === 'end' ? spot.x - w : spot.x;
      if (left < minLeft) spots.set(n.id, { ...spot, x: spot.x + (minLeft - left) });
    }
    return { pos, rad, spots };
  }, []);

  // Which papers and lines are in focus: the paper, everything it is linked to.
  const near = useMemo(() => {
    const nodes = new Set<string>([FOCUS]);
    const edges = new Set<string>();
    for (const r of [...rel.buildsOn, ...rel.builtOnBy, ...rel.similar, ...rel.coAuthors]) {
      nodes.add(r.id);
      edges.add(r.edgeId);
    }
    return { nodes, edges };
  }, [rel]);

  // Where the clickable name sits in the story sentence, so the pointer can find it. Once, on mount.
  useLayoutEffect(() => {
    const el = name.current;
    const s = strip.current;
    if (!el || !s) return;
    let x = el.offsetWidth / 2;
    let y = el.offsetHeight - 2;
    for (let n: HTMLElement | null = el; n && n !== s; n = n.offsetParent as HTMLElement | null) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    setNameAt(body(x + s.offsetLeft, y + s.offsetTop));
  }, []);

  const wei = geo.pos.get(FOCUS)!;
  const ref = (r: Related, hot = false) => (
    <span
      key={r.edgeId}
      ref={hot ? name : undefined}
      className={`${hot ? 'd-hot ' : ''}font-sans font-bold text-[0.82em] text-black underline decoration-accent decoration-2 underline-offset-4 px-0.5`}
      style={hot ? at(T.peek, 0.2) : undefined}
    >
      {labelOf(r.id)}
    </span>
  );
  const sharedNames = Array.from(new Set(rel.coAuthors.flatMap((r) => r.names ?? [])));

  const edgePath = (e: (typeof EDGES)[number]) => {
    const a = geo.pos.get(e.type === 'citation' ? e.target : e.source)!;
    const b = geo.pos.get(e.type === 'citation' ? e.source : e.target)!;
    return { a, b, curve: curveFor(e.type, a, b, K) };
  };
  const citations = EDGES.filter((e) => e.type === 'citation');
  const litLinks = EDGES.filter((e) => near.edges.has(e.id));

  return (
    <>
      <SceneFrame label="Knowledge graph">
        {/* Map */}
        <svg width={MAP_W} height={MAP_H} viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="absolute left-0 top-0" role="img" aria-label="Twelve papers placed by year, with lines to the work each builds on">
          <g transform={`translate(${PAD - 20} 0)`}>
          <defs>
            {litLinks
              .filter((e) => e.type === 'citation')
              .map((e) => {
                const { a, b } = edgePath(e);
                return (
                  <linearGradient key={e.id} id={`dg-${e.id}`} gradientUnits="userSpaceOnUse" x1={a.x} y1={a.y} x2={b.x} y2={b.y}>
                    <stop offset="0%" stopColor={lineColor(BY_ID.get(e.target)!.year)} />
                    <stop offset="100%" stopColor={lineColor(BY_ID.get(e.source)!.year)} />
                  </linearGradient>
                );
              })}
          </defs>

          {/* Year axis */}
          <g className="d-fade" style={at(T.axis, 0.5)} aria-hidden>
            <line x1={yearX(YEAR_RANGE.min) * K} x2={yearX(YEAR_RANGE.max) * K} y1={AXIS_Y} y2={AXIS_Y} stroke={INK} strokeWidth={2} />
            {YEARS.map((y) => {
              const x = yearX(y) * K;
              const label = (fill: string, opacity: number, weight: number) => (
                <text x={x} y={AXIS_Y + 20} textAnchor="middle" fontSize={9.5} fontWeight={weight} letterSpacing="0.08em" fill={fill} fillOpacity={opacity} fontFamily={FONT}>
                  {y}
                </text>
              );
              const active = y === focus.year;
              return (
                <g key={y}>
                  <line x1={x} x2={x} y1={AXIS_Y} y2={AXIS_Y + 6} stroke={INK} strokeWidth={2} />
                  {active ? (
                    <>
                      <g className="d-off" style={at(T.hover, 0.3)}>{label(INK, 0.45, 700)}</g>
                      <g className="d-fade" style={at(T.hover, 0.3)}>{label(ACCENT, 1, 900)}</g>
                    </>
                  ) : (
                    label(INK, 0.45, 700)
                  )}
                </g>
              );
            })}
          </g>

          {/* Resting lines: faint hairlines, from the cited paper to the citing one. */}
          <g className="d-fade" style={at(T.rest, 0.6)} fill="none" stroke={INK} strokeWidth={1.25} strokeLinecap="round">
            {citations.map((e) => (
              <path
                key={e.id}
                d={edgePath(e).curve.d}
                opacity={0.24}
                className={near.edges.has(e.id) ? undefined : 'd-dim'}
                style={near.edges.has(e.id) ? undefined : at(T.hover, 0.4)}
              />
            ))}
          </g>

          {/* Lines lit by the hovered paper: citations flow old to new, similarity is dashed blue, shared authors dotted. */}
          <g className="d-fade" style={at(T.hover, 0.5)} fill="none" strokeLinecap="round">
            {litLinks.map((e) => {
              const { curve } = edgePath(e);
              if (e.type === 'citation')
                return (
                  <path
                    key={e.id}
                    d={curve.d}
                    stroke={`url(#dg-${e.id})`}
                    strokeWidth={2.75}
                    strokeDasharray="12 9"
                    className="tm-flow"
                    style={{ '--tm-flow-len': 21, '--tm-dur': '0.9s' } as React.CSSProperties}
                  />
                );
              if (e.type === 'semantic_similarity') return <path key={e.id} d={curve.d} stroke={ACCENT} strokeWidth={1.75} strokeDasharray="5 5" opacity={0.9} />;
              return <path key={e.id} d={curve.d} stroke={INK} strokeWidth={2.5} strokeDasharray="0.1 7" opacity={0.85} />;
            })}
          </g>

          {/* Papers, each arriving at its year. */}
          {NODES.map((n, i) => {
            const p = geo.pos.get(n.id)!;
            const r = geo.rad.get(n.id)!;
            const spot = geo.spots.get(n.id)!;
            const label = labelOf(n.id);
            const lw = estimateLabelWidth(label, LABEL_PX);
            const arrives = 6 + (n.year - YEAR_RANGE.min) * 2 + (i > 0 && NODES[i - 1]!.year === n.year ? 1 : 0);
            const inFocus = near.nodes.has(n.id);
            const isFocus = n.id === FOCUS;
            const lx = spot.anchor === 'middle' ? spot.x : spot.anchor === 'start' ? spot.x + 3 : spot.x - 3;
            const ly = spot.y + LABEL_PX + 1;
            return (
              <g key={n.id} className="d-pop" style={at(arrives, 0.45)}>
                <g className={inFocus ? undefined : 'd-dim'} style={inFocus ? undefined : at(T.hover, 0.4)}>
                  {n.seed ? <circle cx={p.x} cy={p.y} r={r + 9} fill="none" stroke={ACCENT} strokeWidth={1.5} strokeDasharray="4 5" opacity={0.6} /> : null}
                  {isFocus ? <circle className="d-fade" style={at(T.hover, 0.3)} cx={p.x + 3} cy={p.y + 3} r={r} fill={INK} /> : null}
                  <circle cx={p.x} cy={p.y} r={r} fill={yearColor(n.year, YEAR_RANGE)} stroke={INK} strokeWidth={2} />
                  {isFocus ? <circle className="d-fade" style={at(T.hover, 0.3)} cx={p.x} cy={p.y} r={r} fill="none" stroke={INK} strokeWidth={3.5} /> : null}
                  {n.id === PEEKED ? <circle className="d-fade" style={at(T.peek, 0.3)} cx={p.x} cy={p.y} r={r + 6} fill="none" stroke={ACCENT} strokeWidth={3} /> : null}
                  {isFocus ? (
                    <circle className="d-fade" style={at(T.pin, 0.3)} cx={p.x} cy={p.y} r={r + 6} fill="none" stroke={ACCENT} strokeWidth={3} />
                  ) : null}
                  <text x={lx} y={ly} textAnchor={spot.anchor} fill={INK} stroke="#fff" strokeWidth={4} paintOrder="stroke" fontSize={LABEL_PX} fontWeight={800} fontFamily={FONT}>
                    {label}
                  </text>
                  {isFocus ? (
                    <g className="d-fade" style={at(T.hover, 0.3)}>
                      <rect
                        x={spot.anchor === 'middle' ? spot.x - lw / 2 : spot.anchor === 'start' ? spot.x - 4 : spot.x - lw + 4}
                        y={spot.y - 1}
                        width={lw}
                        height={LABEL_PX + 8}
                        fill={INK}
                      />
                      <text x={lx} y={ly} textAnchor={spot.anchor} fill="#fff" fontSize={LABEL_PX} fontWeight={800} fontFamily={FONT}>
                        {label}
                      </text>
                    </g>
                  ) : null}
                </g>
              </g>
            );
          })}
          </g>
        </svg>
        <Eyebrow className="absolute left-4 top-3.5 text-black/40">
          <span className="d-fade inline-block" style={at(T.rest, 0.4)}>Hover a paper to trace it · Click to pin</span>
        </Eyebrow>

        {/* Inspector: a key to the map until a paper is pinned, then that paper's relations. */}
        <aside className="absolute top-0 bottom-[72px] right-0 w-[236px] border-l-2 border-black bg-white">
          <div className="d-off absolute inset-0 p-4" style={at(T.pin, 0.25)}>
            <Eyebrow>How to read it</Eyebrow>
            <p className="mt-4 text-[11px] font-sans font-bold text-black">Colour is the year</p>
            <div className="mt-2 h-2 border border-black" style={{ background: `linear-gradient(90deg, ${yearColor(YEAR_RANGE.min, YEAR_RANGE)}, ${yearColor((YEAR_RANGE.min + YEAR_RANGE.max) / 2, YEAR_RANGE)}, ${yearColor(YEAR_RANGE.max, YEAR_RANGE)})` }} />
            <div className="mt-1 flex justify-between text-[9px] font-sans font-bold text-black/50">
              <span>{YEAR_RANGE.min}</span>
              <span>{YEAR_RANGE.max}</span>
            </div>
            <p className="mt-4 text-[11px] font-sans font-bold text-black">Size is citations</p>
            <div className="mt-2 flex items-end gap-2">
              {[10, 16, 24].map((d) => (
                <span key={d} className="block rounded-full border-2 border-black bg-[#bfd3f2]" style={{ width: d, height: d }} />
              ))}
            </div>
            <p className="mt-4 text-[11px] font-sans font-bold text-black">Lines</p>
            <ul className="mt-2 space-y-2 text-[11px] font-sans text-black/70">
              <li className="flex items-center gap-2"><svg width="30" height="6"><line x1="0" y1="3" x2="30" y2="3" stroke={INK} strokeWidth="2.5" strokeDasharray="8 5" /></svg>Builds on</li>
              <li className="flex items-center gap-2"><svg width="30" height="6"><line x1="0" y1="3" x2="30" y2="3" stroke={ACCENT} strokeWidth="2" strokeDasharray="5 4" /></svg>Close in meaning</li>
              <li className="flex items-center gap-2"><svg width="30" height="6"><line x1="1" y1="3" x2="29" y2="3" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeDasharray="0.1 6" /></svg>Shared authors</li>
            </ul>
          </div>

          <div className="d-up absolute inset-0 px-4 pt-4" style={at(T.pin, 0.4)}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans font-black text-[15px] text-black whitespace-nowrap">{labelOf(FOCUS)}</span>
              <Tag tone="accent" className="whitespace-nowrap">{ROLE_LABEL[rel.role]}</Tag>
            </div>
            <p className="mt-1.5 font-serif text-[12.5px] leading-snug text-black line-clamp-2">{focus.title}</p>
            <div className="mt-3.5 space-y-2.5">
              {(
                [
                  ['buildsOn', rel.buildsOn],
                  ['builtOnBy', rel.builtOnBy],
                  ['similar', rel.similar],
                  ['coAuthor', rel.coAuthors],
                ] as const
              ).map(([kind, items]) => (
                <div key={kind}>
                  <Eyebrow>{RELATION_LABEL[kind]}</Eyebrow>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {items.map((r) => (
                      <span key={r.edgeId} className="h-6 px-2 border-2 border-black flex items-center text-[10px] font-sans font-bold text-black whitespace-nowrap">
                        {labelOf(r.id)}
                        {r.score != null ? <span className="ml-1.5 font-normal text-black/45">{r.score.toFixed(2)}</span> : null}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Story strip */}
        <div ref={strip} className="absolute left-0 right-0 bottom-0 h-[72px] border-t-2 border-black bg-white px-5 pt-2.5">
          <div className="d-off absolute inset-x-5 top-2.5" style={at(T.hover, 0.25)}>
            <Eyebrow className="text-accent">Your library</Eyebrow>
            <p className="mt-1.5 font-serif text-[16px] leading-[1.3] tracking-tight text-black">
              {NODES.length} papers, {YEAR_RANGE.min} to {Math.max(...NODES.map((n) => n.year))}, with {EDGES.filter((e) => e.type === 'citation').length} builds-on links between them.
            </p>
          </div>
          <div className="d-fade relative" style={at(T.hover, 0.3)}>
            <Eyebrow className="text-accent">
              {labelOf(FOCUS)} · {ROLE_LABEL[rel.role]}
              <span className="text-black/35"> · {compactCount(focus.citations)} citations</span>
              <span className="d-fade text-black/35" style={at(T.pin, 0.3)}> · pinned</span>
            </Eyebrow>
            <p className="mt-1.5 font-serif text-[15px] leading-[1.3] tracking-tight text-black">
              {labelOf(FOCUS)} {rel.buildsOn.length ? <>builds on {joinWith(rel.buildsOn.map((r) => ref(r)))}. </> : null}
              {rel.builtOnBy.length ? <>{joinWith(rel.builtOnBy.map((r) => ref(r)))} {rel.builtOnBy.length === 1 ? 'builds' : 'build'} on it. </> : null}
              {rel.similar.length ? <>Closest in meaning: {joinWith(rel.similar.map((r) => ref(r, r.id === PEEKED)))}. </> : null}
              {rel.coAuthors.length ? <>Shares {sharedNames.length === 1 ? sharedNames[0] : 'authors'} with {joinWith(rel.coAuthors.map((r) => ref(r)))}.</> : null}
            </p>
          </div>
        </div>
      </SceneFrame>
      <Pointer
        from={body(500, 70)}
        moves={[
          { at: 38, len: 1.6, to: body(wei.x + 4, wei.y + 4) },
          { at: 76, len: 1.5, to: nameAt },
        ]}
        presses={[64]}
        showAt={37}
        hideAt={93}
      />
    </>
  );
}
