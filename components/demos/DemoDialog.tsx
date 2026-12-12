'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from 'lucide-react';
import { DEMOS, getDemo, type Demo, type DemoId } from '@/lib/demos';
import { CANVAS } from './kit';
import { CAPTIONS } from './scenes/captions';
import { getLoadedScene, loadScene } from './scenes';
import './demos.css';

/**
 * The demo player: a list of short feature demos beside a 16:9 stage.
 *
 * Each demo is a self-playing scene (components/demos/scenes) drawn on an 800x450
 * canvas and scaled to the stage. Its whole timeline is CSS (demos.css); React
 * only holds which demo is open, whether it is playing and a `run` counter.
 * Pausing is a class on the stage, restarting (and looping) is a new `run`, which
 * remounts the scene so every animation begins again together. Nothing in React
 * changes while a scene plays, so a phone's compositor does the work.
 *
 * Renders above the product tour (z-[70..72]), hence z-[90] / z-[91].
 */

const CHIP: Record<DemoId, string> = { search: 'Search', graph: 'Graph', outline: 'Outline', gaps: 'Gaps', defence: 'Defence', collaborate: 'Collaborate' };

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function DemoDialog({ open, initialId, onClose }: { open: boolean; initialId: DemoId | null; onClose: () => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="tm-fade-in fixed inset-0 z-[90] bg-black/60" />
        <div className="fixed inset-0 z-[91] flex items-center justify-center p-3 sm:p-6 pointer-events-none">
          <Player initialId={initialId} />
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Everything inside the dialog. Mounted only while open, so it starts fresh each time. */
function Player({ initialId }: { initialId: DemoId | null }) {
  const [reduced] = useState(prefersReducedMotion);
  const [id, setId] = useState<DemoId>(initialId ?? DEMOS[0]!.id);
  const [playing, setPlaying] = useState(!reduced);
  const [run, setRun] = useState(0);
  const [mode, setMode] = useState<'animated' | 'real'>('animated');
  const playRef = useRef<HTMLButtonElement | null>(null);

  const demo = getDemo(id);
  const index = DEMOS.findIndex((d) => d.id === id);
  const real = mode === 'real' && demo.recording ? demo.recording : null;

  const select = useCallback(
    (next: DemoId) => {
      setId(next);
      setMode('animated');
      setPlaying(!reduced);
      setRun((r) => r + 1);
    },
    [reduced]
  );
  const step = useCallback(
    (dir: 1 | -1) => {
      select(DEMOS[(index + dir + DEMOS.length) % DEMOS.length]!.id);
      playRef.current?.focus();
    },
    [index, select]
  );
  const restart = useCallback(() => {
    setPlaying(true);
    setRun((r) => r + 1);
    // Keep Space meaning play/pause rather than "press Restart again".
    playRef.current?.focus();
  }, []);
  const loop = useCallback(() => setRun((r) => r + 1), []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    // The video has its own keys; buttons keep the Space that presses them.
    if (t.closest('video, input, textarea, select')) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    } else if (e.key === ' ' && !t.closest('button, a') && !real && !reduced) {
      e.preventDefault();
      setPlaying((p) => !p);
    }
  };

  return (
    <Dialog.Content
      onKeyDown={onKeyDown}
      onOpenAutoFocus={(e) => {
        // Land on Play, so Space does what the key hint says.
        e.preventDefault();
        (playRef.current ?? (e.currentTarget as HTMLElement | null))?.focus();
      }}
      className="tm-fade-up pointer-events-auto relative w-full max-w-[1120px] max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] overflow-y-auto bg-white border-2 border-black shadow-impact focus:outline-none"
    >
      <Dialog.Close
        aria-label="Close"
        className="absolute top-2.5 right-2.5 z-10 w-9 h-9 flex items-center justify-center bg-white hover:bg-black hover:text-white transition-colors"
      >
        <X size={18} strokeWidth={2.5} />
      </Dialog.Close>

      <div className="md:grid md:grid-cols-[250px_minmax(0,1fr)]">
        <DemoList id={id} onSelect={select} />

        <div className="min-w-0 p-4 sm:p-6">
          <p className="text-[10px] font-sans font-black uppercase tracking-[0.2em] text-accent">
            Demo {String(index + 1).padStart(2, '0')}
            <span className="text-black/30"> / {String(DEMOS.length).padStart(2, '0')}</span>
          </p>
          <Dialog.Title className="mt-2 pr-10 font-serif text-[26px] sm:text-[32px] leading-[1.08] tracking-tight text-black">{demo.title}</Dialog.Title>
          <Dialog.Description className="mt-2 min-h-[3.1rem] text-[14px] font-sans leading-relaxed text-black/60 max-w-[58ch]">{demo.blurb}</Dialog.Description>

          {demo.recording ? <ModeSwitch mode={mode} onChange={setMode} /> : null}

          <div className="mt-4">
            {real ? (
              <div className="relative aspect-video border-2 border-black bg-white overflow-hidden">
                <video key={demo.id} className="absolute inset-0 w-full h-full object-contain" controls playsInline preload="metadata" poster={real.poster}>
                  <source src={real.mp4} type="video/mp4" />
                  {real.webm ? <source src={real.webm} type="video/webm" /> : null}
                </video>
              </div>
            ) : (
              <AnimatedStage demo={demo} run={run} playing={playing} reduced={reduced} onLoop={loop}>
                <Controls
                  demo={demo}
                  run={run}
                  playing={playing}
                  reduced={reduced}
                  playRef={playRef}
                  onToggle={() => setPlaying((p) => !p)}
                  onRestart={restart}
                  onPrev={() => step(-1)}
                  onNext={() => step(1)}
                />
              </AnimatedStage>
            )}
          </div>
        </div>
      </div>
    </Dialog.Content>
  );
}

/** Desktop: the demos as a list. Phones: a row of chips above the stage. */
function DemoList({ id, onSelect }: { id: DemoId; onSelect: (id: DemoId) => void }) {
  const chipsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    chipsRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [id]);

  return (
    <nav aria-label="Demos" className="border-b-2 md:border-b-0 md:border-r-2 border-black">
      <div ref={chipsRef} className="md:hidden flex gap-2 overflow-x-auto px-3 py-3 mr-12 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {DEMOS.map((d, i) => (
          <button
            key={d.id}
            type="button"
            onClick={() => onSelect(d.id)}
            aria-current={d.id === id ? 'true' : undefined}
            className={`shrink-0 h-9 px-3 border-2 border-black text-[10px] font-sans font-black uppercase tracking-widest whitespace-nowrap transition-colors ${
              d.id === id ? 'bg-black text-white' : 'bg-white text-black hover:bg-black/5'
            }`}
          >
            {i + 1}. {CHIP[d.id]}
          </button>
        ))}
      </div>

      <ul className="hidden md:block">
        {DEMOS.map((d, i) => {
          const on = d.id === id;
          return (
            <li key={d.id} className="border-b-2 border-black last:border-b-0">
              <button
                type="button"
                onClick={() => onSelect(d.id)}
                aria-current={on ? 'true' : undefined}
                className={`relative w-full text-left px-5 py-4 transition-colors ${on ? 'bg-black text-white' : 'bg-white text-black hover:bg-black/[0.04]'}`}
              >
                <span className="flex items-baseline justify-between gap-3 text-[10px] font-sans font-black uppercase tracking-[0.2em]">
                  <span className={on ? 'text-accent' : 'text-black/35'}>{String(i + 1).padStart(2, '0')}</span>
                  <span className={on ? 'text-white/50' : 'text-black/35'}>{fmt(d.durationSec)}</span>
                </span>
                <span className="mt-1.5 block font-serif text-[18px] leading-tight tracking-tight">{d.title}</span>
                <span className={`mt-1 block text-[12px] font-sans leading-snug ${on ? 'text-white/60' : 'text-black/50'}`}>{d.blurb}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ModeSwitch({ mode, onChange }: { mode: 'animated' | 'real'; onChange: (m: 'animated' | 'real') => void }) {
  return (
    <div role="tablist" aria-label="Demo format" className="mt-4 flex w-fit border-2 border-black">
      {(['animated', 'real'] as const).map((m, i) => (
        <button
          key={m}
          role="tab"
          type="button"
          aria-selected={mode === m}
          onClick={() => onChange(m)}
          className={`h-8 px-4 text-[10px] font-sans font-black uppercase tracking-widest transition-colors ${i > 0 ? 'border-l-2 border-black' : ''} ${
            mode === m ? 'bg-black text-white' : 'bg-white text-black hover:bg-black/5'
          }`}
        >
          {m === 'animated' ? 'Animated' : 'Real app'}
        </button>
      ))}
    </div>
  );
}

/**
 * The stage: the scaled scene, its caption strip and the controls (children),
 * all sharing one --demo-d so they run in step. `run` keys the timeline.
 */
function AnimatedStage({
  demo,
  run,
  playing,
  reduced,
  onLoop,
  children,
}: {
  demo: Demo;
  run: number;
  playing: boolean;
  reduced: boolean;
  onLoop: () => void;
  children: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0);
  const [Scene, setScene] = useState<React.ComponentType | null>(() => getLoadedScene(demo.id));
  const [sceneId, setSceneId] = useState(demo.id);

  // Fit the 800x450 canvas to the stage. Runs on resize only, never while playing.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / CANVAS.w);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let live = true;
    const ready = getLoadedScene(demo.id);
    if (ready) {
      setScene(() => ready);
      setSceneId(demo.id);
      return;
    }
    setScene(null);
    void loadScene(demo.id).then((C) => {
      if (!live) return;
      setScene(() => C);
      setSceneId(demo.id);
    });
    return () => {
      live = false;
    };
  }, [demo.id]);

  const ready = Scene != null && sceneId === demo.id && scale > 0;
  const captions = CAPTIONS[demo.id];
  const style = { '--demo-d': `${demo.durationSec}s` } as React.CSSProperties;

  return (
    <div className={`dm-stage ${playing ? '' : 'dm-paused'} ${reduced ? 'dm-still' : ''}`} style={style}>
      <div ref={box} className="relative aspect-video border-2 border-black bg-white overflow-hidden" role="img" aria-label={`Animated demo: ${demo.title}`}>
        {ready ? (
          <div
            key={`${demo.id}-${run}`}
            className="d-scene absolute left-0 top-0 origin-top-left"
            style={{ width: CANVAS.w, height: CANVAS.h, transform: `scale(${scale})` }}
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget && !reduced) onLoop();
            }}
          >
            <Scene />
          </div>
        ) : null}
      </div>

      <div key={`cap-${demo.id}-${run}`} className="relative mt-3 h-[3.1rem] sm:h-8" aria-live="polite">
        {captions.map((c, i) => {
          const next = captions[i + 1];
          const text = (
            <span className="absolute inset-0 flex items-center gap-3 text-[15px] sm:text-[17px] font-sans font-bold leading-tight text-black">
              <span className="text-[10px] font-black tracking-[0.2em] text-accent">{String(i + 1).padStart(2, '0')}</span>
              {c.text}
            </span>
          );
          return (
            <span key={c.text} className="d-fade absolute inset-0" style={{ '--at': c.at / 100, '--len': '0.3s' } as React.CSSProperties}>
              {next ? (
                <span className="d-off absolute inset-0" style={{ '--at': next.at / 100, '--len': '0.15s' } as React.CSSProperties}>
                  {text}
                </span>
              ) : (
                text
              )}
            </span>
          );
        })}
      </div>

      {children}
    </div>
  );
}

function Controls({
  demo,
  run,
  playing,
  reduced,
  playRef,
  onToggle,
  onRestart,
  onPrev,
  onNext,
}: {
  demo: Demo;
  run: number;
  playing: boolean;
  reduced: boolean;
  playRef: React.MutableRefObject<HTMLButtonElement | null>;
  onToggle: () => void;
  onRestart: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  const btn = 'w-10 h-10 shrink-0 flex items-center justify-center border-2 border-black bg-white text-black hover:bg-black hover:text-white transition-colors disabled:opacity-30 disabled:hover:bg-white disabled:hover:text-black';
  return (
    <div className="mt-3 pt-3 border-t-2 border-black">
      <div className="flex items-center gap-2">
        <button ref={playRef} type="button" onClick={onToggle} disabled={reduced} aria-label={playing ? 'Pause' : 'Play'} className={btn}>
          {playing ? <Pause size={16} strokeWidth={2.5} /> : <Play size={16} strokeWidth={2.5} />}
        </button>
        <button type="button" onClick={onRestart} disabled={reduced} aria-label="Restart" className={btn}>
          <RotateCcw size={16} strokeWidth={2.5} />
        </button>
        <div className="flex-1 min-w-0 mx-2 h-2 bg-black/10 overflow-hidden" aria-hidden>
          <div key={`${demo.id}-${run}`} className="d-progress h-full bg-accent" />
        </div>
        <span className="hidden sm:block text-[10px] font-sans font-black uppercase tracking-widest text-black/40 tabular-nums">{fmt(demo.durationSec)}</span>
        <button type="button" onClick={onPrev} aria-label="Previous demo" className={btn}>
          <ChevronLeft size={16} strokeWidth={2.5} />
        </button>
        <button type="button" onClick={onNext} aria-label="Next demo" className={btn}>
          <ChevronRight size={16} strokeWidth={2.5} />
        </button>
      </div>
      <p className={`mt-2 text-[10px] font-sans font-bold uppercase tracking-widest text-black/35 ${reduced ? '' : 'hidden sm:block'}`}>
        {reduced ? 'Motion is off on your device. Showing the finished frame.' : 'Space pauses · Left and right arrows change demo · Esc closes'}
      </p>
    </div>
  );
}
