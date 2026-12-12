'use client';

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useProject } from '@/hooks/useProject';
import { useSidebar } from '@/context/SidebarContext';
import { useDemos } from '@/components/demos/DemosProvider';
import { DEMOS, type DemoId } from '@/lib/demos';
import { apiClient } from '@/lib/apiClient';
import { TOUR_STEPS, type TourStep } from './steps';

/**
 * Product tour: a welcome card on a user's first visit, then a spotlight walk
 * through the real app (components/tour/steps.ts). Replayable from the topbar's
 * "?" button, the user menu and Settings via `useTour().start()`.
 *
 * Whether a user has seen it is stored on their account (GET/PUT /api/me/tour),
 * so a new device doesn't offer it again, and cached per user in localStorage so
 * returning visits don't wait on the network. If the account can't be reached the
 * browser flag alone decides, and the worst case is one extra offer.
 *
 * Which steps apply is decided as the tour goes, not up front: whether the
 * library has papers is only known once the Knowledge graph page has loaded, so
 * graph steps wait for that, then step past whatever doesn't apply (see isVisible).
 */

type TourContextValue = {
  start: () => void;
  active: boolean;
};

const TourContext = createContext<TourContextValue | null>(null);

export function useTour(): TourContextValue {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour must be used within TourProvider');
  return ctx;
}

const seenKey = (uid: string) => `thesismaps:tour:v1:${uid}`;

function readSeen(uid: string): boolean {
  try {
    return window.localStorage.getItem(seenKey(uid)) !== null;
  } catch {
    return false;
  }
}

function cacheSeen(uid: string, how: string) {
  try {
    window.localStorage.setItem(seenKey(uid), how);
  } catch {
    // Storage unavailable (private mode): the account flag still covers it.
  }
}

function markSeen(uid: string, how: 'done' | 'skipped') {
  cacheSeen(uid, how);
  void apiClient.put('/api/me/tour', { outcome: how }).catch(() => undefined);
}

/** True when the account says the tour was already seen (on any device). */
async function accountSeen(): Promise<boolean> {
  try {
    const res = await apiClient.get<{ seen: boolean | null }>('/api/me/tour');
    return res.seen === true;
  } catch {
    return false;
  }
}

/** What the Knowledge graph page has said about the library; unknown until it is on screen. */
type GraphState = 'unknown' | 'ready' | 'empty';

/** Below this width there is no legend and no hover, so those steps are left out. */
const NARROW_PX = 640;

const selectorOf = (step: TourStep) => step.selector ?? `[data-tour="${step.target}"]`;

/** Steps that can only be judged once the graph page has reported its state. */
const dependsOnGraph = (s: TourStep) =>
  s.skipIf === 'empty' || s.showIf === 'empty' || s.needs === 'data' || s.needs === 'selection';

function isVisible(s: TourStep, graph: GraphState, narrow: boolean): boolean {
  if (s.showIf === 'empty') return graph === 'empty';
  if (graph === 'empty' && (s.skipIf === 'empty' || s.needs === 'data' || s.needs === 'selection')) return false;
  if (narrow && (s.skipIf === 'mobile' || s.needs === 'desktop')) return false;
  return true;
}

/** The next applicable step in a direction, or null past either end. */
function neighbor(fromId: string, dir: 1 | -1, graph: GraphState, narrow: boolean): TourStep | null {
  for (let i = TOUR_STEPS.findIndex((s) => s.id === fromId) + dir; i >= 0 && i < TOUR_STEPS.length; i += dir) {
    if (isVisible(TOUR_STEPS[i]!, graph, narrow)) return TOUR_STEPS[i]!;
  }
  return null;
}

export function TourProvider({
  children,
  disableNavigation = false,
}: {
  children: React.ReactNode;
  /** Dev harness only: lets the tour run on a page that has no app routes to go to. */
  disableNavigation?: boolean;
}) {
  const { user } = useAuth();
  const { loading: projectLoading } = useProject();
  const { open: openDemos } = useDemos();
  const router = useRouter();
  const [welcome, setWelcome] = useState(false);
  const [stepId, setStepId] = useState<string | null>(null);
  const [graph, setGraph] = useState<GraphState>('unknown');
  const [narrow, setNarrow] = useState(false);
  /** Which way the tour last moved, so a step that turns out not to apply is passed in that direction. */
  const dir = useRef<1 | -1>(1);
  /** Shown briefly after a skip, so people know where the replay lives. */
  const [skipHint, setSkipHint] = useState(false);

  useEffect(() => {
    const measure = () => setNarrow(window.innerWidth < NARROW_PX);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // First visit: offer the tour once the workspace has loaded behind it.
  useEffect(() => {
    if (!user || projectLoading) return;
    if (readSeen(user.uid)) return;
    let cancelled = false;
    void accountSeen().then((seen) => {
      if (cancelled) return;
      if (seen) cacheSeen(user.uid, 'account');
      else setWelcome(true);
    });
    return () => {
      cancelled = true;
    };
  }, [user, projectLoading]);

  const start = useCallback(() => {
    setWelcome(false);
    setSkipHint(false);
    dir.current = 1;
    setGraph('unknown');
    setStepId(TOUR_STEPS[0]!.id);
  }, []);

  const finish = useCallback(
    (how: 'done' | 'skipped') => {
      if (user) markSeen(user.uid, how);
      setWelcome(false);
      setStepId(null);
      setSkipHint(how === 'skipped');
    },
    [user]
  );

  const move = useCallback(
    (from: string, d: 1 | -1) => {
      dir.current = d;
      const next = neighbor(from, d, graph, narrow);
      if (next) setStepId(next.id);
      else if (d === 1) finish('done');
    },
    [graph, narrow, finish]
  );

  const step = stepId ? TOUR_STEPS.find((s) => s.id === stepId) ?? null : null;
  const order = step ? TOUR_STEPS.indexOf(step) : -1;
  const applicable = TOUR_STEPS.filter((s) => isVisible(s, graph, narrow));

  return (
    <TourContext.Provider value={{ start, active: step !== null }}>
      {children}
      {welcome ? <WelcomeCard onStart={start} onSkip={() => finish('skipped')} /> : null}
      {step ? (
        <TourOverlay
          step={step}
          position={applicable.filter((s) => TOUR_STEPS.indexOf(s) <= order).length}
          total={applicable.length}
          valid={isVisible(step, graph, narrow)}
          hasBack={neighbor(step.id, -1, graph, narrow) !== null}
          navigate={!disableNavigation}
          onGraph={setGraph}
          onNext={() => move(step.id, 1)}
          onBack={() => move(step.id, -1)}
          onPass={() => move(step.id, dir.current)}
          onSkip={() => finish('skipped')}
          onDone={() => finish('done')}
          onGo={(href) => {
            finish('done');
            if (!disableNavigation) router.push(href);
          }}
          onDemos={(id) => {
            finish('done');
            openDemos(id);
          }}
        />
      ) : null}
      {skipHint ? <SkipHint onClose={() => setSkipHint(false)} onReplay={start} /> : null}
    </TourContext.Provider>
  );
}

/** Points at the top bar's "?" button after a skip, then goes away on its own. */
function SkipHint({ onClose, onReplay }: { onClose: () => void; onReplay: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onClose, 9000);
    return () => window.clearTimeout(t);
  }, [onClose]);

  return createPortal(
    <div role="status" className="tm-fade-up fixed z-[60] top-[76px] right-3 md:right-6 w-[calc(100vw-24px)] max-w-[300px] bg-white border-2 border-black shadow-impact p-4">
      {/* Arrow toward the ? button above. */}
      <span aria-hidden className="absolute -top-[9px] right-[62px] md:right-[70px] w-4 h-4 rotate-45 bg-white border-l-2 border-t-2 border-black" />
      <p className="text-[13px] font-sans text-black/70 leading-snug">
        No problem. You can take the tour any time from the <strong className="text-black">?</strong> button up here.
      </p>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" onClick={onReplay} className="h-9 px-4 bg-black text-white text-[10px] font-sans font-black uppercase tracking-widest hover:bg-accent transition-colors">
          Take it now
        </button>
        <button type="button" onClick={onClose} className="text-[10px] font-sans font-black uppercase tracking-widest text-black/45 hover:text-black">
          Got it
        </button>
      </div>
    </div>,
    document.body
  );
}

/** First-visit offer. Plain fixed layer rather than the Radix modal so the tour can take over without a dialog closing animation in between. */
function WelcomeCard({ onStart, onSkip }: { onStart: () => void; onSkip: () => void }) {
  const startRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => startRef.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onSkip();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip]);

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55" role="dialog" aria-modal="true" aria-labelledby="tour-welcome-title">
      <div className="tm-fade-up w-full max-w-md bg-white border-2 border-black shadow-impact p-7">
        <p className="text-[10px] font-sans font-black uppercase tracking-[0.22em] text-accent">Welcome to ThesisMaps</p>
        <h2 id="tour-welcome-title" className="mt-3 font-serif text-[32px] leading-[1.05] tracking-tight text-black">
          A few minutes to find your way around.
        </h2>
        <p className="mt-3 text-sm font-sans text-black/60 leading-relaxed">
          A short walk through the workspace: where to find papers, where they go, and how your library turns into a
          map, an outline and a defence. There are short demo videos at the end, and you can leave at any point.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            ref={startRef}
            type="button"
            onClick={onStart}
            className="h-12 px-6 bg-black text-white text-[11px] font-sans font-black uppercase tracking-widest shadow-impact hover:bg-accent transition-colors"
          >
            Take the tour
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="h-12 px-6 border-2 border-black text-black text-[11px] font-sans font-black uppercase tracking-widest hover:bg-black hover:text-white transition-colors"
          >
            Skip for now
          </button>
        </div>
        <p className="mt-4 text-[11px] font-sans text-black/40">You can replay it any time from the ? button at the top of the page.</p>
      </div>
    </div>,
    document.body
  );
}

const PAD = 8;
const CARD_W = 340;
const GAP = 16;
/** How long to wait for a step's element to appear (after navigating) before showing the card centred. */
const FIND_TIMEOUT_MS = 4000;
/** A card whose target hasn't appeared yet stays hidden this long, so it doesn't flash centred first. */
const SETTLE_MS = 600;
/** Steps that only apply when their element exists give up this long after the page is ready. */
const MISSING_SKIP_MS = 1000;
/** The graph's controls column, which a card inside the canvas keeps clear of. */
const CONTROLS_CLEAR = 232;

type Box = { top: number; left: number; width: number; height: number };

const sameBox = (a: Box | null, b: Box) => !!a && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;

function boxOf(el: Element | null): Box | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
}

function TourOverlay({
  step,
  position,
  total,
  valid,
  hasBack,
  navigate,
  onGraph,
  onNext,
  onBack,
  onPass,
  onSkip,
  onDone,
  onGo,
  onDemos,
}: {
  step: TourStep;
  position: number;
  total: number;
  /** False when the step turned out not to apply (e.g. graph steps with an empty library). */
  valid: boolean;
  hasBack: boolean;
  navigate: boolean;
  onGraph: (state: GraphState) => void;
  onNext: () => void;
  onBack: () => void;
  /** Move past this step in the direction the tour was travelling. */
  onPass: () => void;
  onSkip: () => void;
  onDone: () => void;
  onGo: (href: string) => void;
  onDemos: (id?: DemoId) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { open: openSidebar, close: closeSidebar } = useSidebar();
  const [box, setBox] = useState<Box | null>(null);
  const [holeBox, setHoleBox] = useState<Box | null>(null);
  const [missing, setMissing] = useState(false);
  const [settled, setSettled] = useState(false);
  /** The graph page's own report of the library: null while it isn't on screen or is loading. */
  const [live, setLive] = useState<'ready' | 'empty' | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const [cardPos, setCardPos] = useState<{ top: number; left: number } | null>(null);

  const onRoute = !navigate || !step.route || pathname === step.route;
  const resolving = dependsOnGraph(step) && !live && !missing;
  const showing = valid && !resolving && (!!box || missing || settled);
  const found = !!box;
  const last = step.kind === 'demos';
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = reduceMotion ? 'none' : undefined;

  // Go to the step's page, and open or close the mobile drawer for it.
  useEffect(() => {
    if (navigate && step.route && pathname !== step.route) router.push(step.route);
    if (window.innerWidth < 1024) {
      if (step.inSidebar) openSidebar();
      else closeSidebar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id]);

  // A step that doesn't apply (the graph page said the library is empty) is passed over.
  useEffect(() => {
    if (!valid) onPass();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valid, step.id]);

  // Bridge actions. `enter` waits for the page and, for graph steps, for the graph
  // itself, so nothing is sent before it exists. `leave` runs when the tour moves
  // out of the step's group, and when the tour ends however it ends.
  const passRef = useRef(onPass);
  passRef.current = onPass;
  const entered = useRef<string | null>(null);
  const settledAt = useRef<number | null>(null);
  const ready = valid && onRoute && !resolving;
  useEffect(() => {
    if (!ready || entered.current === step.id) return;
    entered.current = step.id;
    step.enter?.();
  }, [ready, step]);
  const prev = useRef<TourStep | null>(null);
  useEffect(() => {
    const p = prev.current;
    if (p?.leave && p.group !== step.group) p.leave();
    prev.current = step;
  }, [step]);
  useEffect(() => () => prev.current?.leave?.(), []);

  // Find the target (it may not exist until navigation finishes), then keep its
  // rectangle current through scrolling, resizing and layout shifts.
  useEffect(() => {
    setBox(null);
    setHoleBox(null);
    setMissing(false);
    setSettled(false);
    settledAt.current = null;
    let raf = 0;
    let el: Element | null = null;
    let holeEl: Element | null = null;
    let passed = false;
    const startedAt = performance.now();
    const settle = window.setTimeout(() => setSettled(true), SETTLE_MS);
    const needsGraph = dependsOnGraph(step);
    const optional = step.skipIf === 'missing' || step.needs === 'desktop';
    const measure = () => {
      const now = performance.now();
      const state = document.querySelector('[data-tour="graph-canvas"]')?.getAttribute('data-tour-state');
      const report = state === 'ready' || state === 'empty' ? state : null;
      setLive(report);
      if (report) onGraph(report);
      if (!el || !el.isConnected) el = document.querySelector(selectorOf(step));
      if (step.hole && (!holeEl || !holeEl.isConnected)) holeEl = document.querySelector(step.hole);
      const next = boxOf(el);
      if (next) {
        setBox((p) => (sameBox(p, next) ? p : next));
        setMissing(false);
      }
      if (step.hole) {
        const h = boxOf(holeEl);
        if (h) setHoleBox((p) => (sameBox(p, h) ? p : h));
      }
      const pageReady = !needsGraph || report !== null;
      if (pageReady && settledAt.current === null) settledAt.current = now;
      if (!el && optional && !passed && settledAt.current !== null && now - settledAt.current > MISSING_SKIP_MS) {
        passed = true;
        passRef.current();
      } else if (!next && now - startedAt > FIND_TIMEOUT_MS) {
        setMissing(true);
      }
      raf = requestAnimationFrame(measure);
    };
    raf = requestAnimationFrame(measure);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(settle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id]);

  // Bring the target on screen once found.
  useEffect(() => {
    // The map canvas scrolls itself; asking it to scroll into view would shove the page.
    if (step.hole) return;
    const el = document.querySelector(selectorOf(step));
    if (!el || !box) return;
    if (box.top < 64 || box.top + box.height > window.innerHeight) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    // Only on arrival at the step, not on every re-measure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id, !!box]);

  // Clicking the highlighted element moves the tour on (the click itself still
  // happens). Listens on the document so it survives the element being re-rendered.
  useEffect(() => {
    if (!step.advanceOnClick) return;
    const selector = selectorOf(step);
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.(selector)) window.setTimeout(onNext, 0);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [step, onNext]);

  // Highlight-only steps: nothing behind the spotlight can be clicked or tabbed to.
  useEffect(() => {
    if (!step.lock || !found) return;
    const el = document.querySelector(selectorOf(step));
    el?.setAttribute('inert', '');
    return () => el?.removeAttribute('inert');
  }, [step, found]);

  // Place the card beside the target on the side the step prefers, else wherever
  // it fits: right of sidebar items, else below, else above, else beside.
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const h = card.getBoundingClientRect().height;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(CARD_W, vw - 32);
    if (!box || missing) {
      setCardPos({ top: Math.max(16, (vh - h) / 2), left: (vw - w) / 2 });
      return;
    }
    const hole = { top: box.top - PAD, left: box.left - PAD, bottom: box.top + box.height + PAD, right: box.left + box.width + PAD };
    const at: Record<'left' | 'right' | 'top' | 'bottom', { top: number; left: number } | null> = {
      right: hole.right + GAP + w <= vw - 16 ? { left: hole.right + GAP, top: box.top + box.height / 2 - h / 2 } : null,
      left: hole.left - GAP - w >= 16 ? { left: hole.left - GAP - w, top: box.top + box.height / 2 - h / 2 } : null,
      bottom: hole.bottom + GAP + h <= vh - 16 ? { top: hole.bottom + GAP, left: box.left + box.width / 2 - w / 2 } : null,
      top: hole.top - GAP - h >= 16 ? { top: hole.top - GAP - h, left: box.left + box.width / 2 - w / 2 } : null,
    };
    // A ringed paper inside a bright canvas: the card goes in the bottom corner on
    // the far side from the paper, clear of the lines and the card that hovering opens.
    if (holeBox) {
      const farRight = box.left + box.width / 2 < holeBox.left + holeBox.width / 2;
      const left = farRight ? holeBox.left + holeBox.width - w - GAP - CONTROLS_CLEAR : holeBox.left + GAP + 8;
      const top = holeBox.top + holeBox.height - GAP - h - 48;
      setCardPos({ top: Math.min(Math.max(16, top), vh - h - 16), left: Math.min(Math.max(16, left), vw - w - 16) });
      return;
    }
    const order = step.inSidebar ? (['right', 'bottom', 'top', 'left'] as const) : (['bottom', 'top', 'right', 'left'] as const);
    const choice = [step.side, ...order].map((s) => (s ? at[s] : null)).find(Boolean);
    // A target as big as the screen (the whole map) leaves no room beside it: sit inside its bottom-left.
    const pos = choice ?? { top: hole.bottom - GAP - h - 48, left: hole.left + GAP + 8 };
    setCardPos({ top: Math.min(Math.max(16, pos.top), vh - h - 16), left: Math.min(Math.max(16, pos.left), vw - w - 16) });
  }, [box, holeBox, missing, step.inSidebar, step.side, step.id, showing]);

  // Focus the primary action when the card appears on a step.
  useEffect(() => {
    if (showing) nextRef.current?.focus({ preventScroll: true });
  }, [step.id, showing]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (last ? onDone : onSkip)();
      else if (e.key === 'ArrowRight') onNext();
      else if (e.key === 'ArrowLeft' && hasBack) onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNext, onBack, onSkip, onDone, last, hasBack]);

  const around = holeBox ?? box;
  const hole = around && !missing ? { top: around.top - PAD, left: around.left - PAD, width: around.width + PAD * 2, height: around.height + PAD * 2 } : null;
  const ring = box && !missing ? { top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 } : null;
  // Dim everything except the hole with four panels, so clicks inside the hole
  // still reach the real element underneath.
  const dim = 'fixed bg-black/55 z-[70]';

  const ghost =
    'h-10 px-4 border-2 border-black text-black text-[10px] font-sans font-black uppercase tracking-widest hover:bg-black hover:text-white transition-colors';

  return createPortal(
    <>
      {hole ? (
        <>
          <div className={dim} style={{ top: 0, left: 0, right: 0, height: Math.max(0, hole.top) }} />
          <div className={dim} style={{ top: hole.top + hole.height, left: 0, right: 0, bottom: 0 }} />
          <div className={dim} style={{ top: hole.top, left: 0, width: Math.max(0, hole.left), height: hole.height }} />
          <div className={dim} style={{ top: hole.top, left: hole.left + hole.width, right: 0, height: hole.height }} />
          {step.lock ? <div aria-hidden className="fixed z-[71]" style={hole} /> : null}
          {ring ? (
            <div
              aria-hidden
              className="fixed z-[71] pointer-events-none border-2 border-accent"
              style={{ ...ring, boxShadow: '0 0 0 4px rgba(0,102,255,0.25)', transition: ease ?? 'all 250ms cubic-bezier(0.16,1,0.3,1)' }}
            />
          ) : null}
        </>
      ) : (
        <div className={`${dim} inset-0`} />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-step-title"
        className="fixed z-[72] bg-white border-2 border-black shadow-impact p-5"
        style={{
          width: `min(${CARD_W}px, calc(100vw - 32px))`,
          top: cardPos?.top ?? -9999,
          left: cardPos?.left ?? -9999,
          // Hidden (not unmounted) while the step waits for its page, so it can be measured.
          visibility: showing ? 'visible' : 'hidden',
          transition: ease ?? 'top 250ms cubic-bezier(0.16,1,0.3,1), left 250ms cubic-bezier(0.16,1,0.3,1)',
        }}
      >
        <div key={step.id} className="tm-fade-up">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-[10px] font-sans font-black uppercase tracking-[0.2em] text-accent">{step.group}</p>
            <p className="shrink-0 text-[10px] font-sans font-black uppercase tracking-[0.2em] text-black">
              {String(position).padStart(2, '0')}
              <span className="text-black/30"> / {String(total).padStart(2, '0')}</span>
            </p>
          </div>
          <h2 id="tour-step-title" className="mt-3 font-serif text-[24px] leading-[1.1] tracking-tight text-black">
            {step.title}
          </h2>
          <p className="mt-2 text-[13px] font-sans text-black/65 leading-relaxed">{step.body}</p>
          {step.cta ? (
            <button
              type="button"
              onClick={() => onGo(step.cta!.href)}
              className="mt-3 text-[10px] font-sans font-black uppercase tracking-widest text-accent underline underline-offset-4 hover:text-black"
            >
              {step.cta.label}
            </button>
          ) : null}
          {missing ? (
            <p className="mt-2 text-[11px] font-sans text-black/40">This part of the page isn&apos;t showing right now. Press Next to carry on.</p>
          ) : null}
        </div>

        {last ? (
          <>
            <ul className="mt-4 border-t-2 border-black" aria-label="Demo videos">
              {DEMOS.map((d) => (
                <li key={d.id} className="border-b border-black/15">
                  <button
                    type="button"
                    onClick={() => onDemos(d.id)}
                    className="group w-full flex items-center justify-between gap-3 py-2 text-left text-[12px] font-sans font-bold text-black hover:text-accent"
                  >
                    <span className="truncate">{d.title}</span>
                    <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold text-black/40 group-hover:text-accent">
                      {d.durationSec}s <ChevronRight size={12} strokeWidth={2.5} aria-hidden />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button
              ref={nextRef}
              type="button"
              onClick={() => onDemos()}
              className="mt-4 w-full h-11 bg-black text-white text-[10px] font-sans font-black uppercase tracking-widest hover:bg-accent transition-colors"
            >
              Watch the demos
            </button>
            <div className="mt-2 flex items-center gap-2">
              {hasBack ? (
                <button type="button" onClick={onBack} className={ghost}>
                  Back
                </button>
              ) : null}
              <button type="button" onClick={onDone} className={`${ghost} ml-auto`}>
                Finish
              </button>
            </div>
          </>
        ) : (
          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              onClick={onSkip}
              className="mr-auto text-[10px] font-sans font-black uppercase tracking-widest text-black/45 hover:text-black underline-offset-4 hover:underline"
            >
              Skip tour
            </button>
            {hasBack ? (
              <button type="button" onClick={onBack} className={ghost}>
                Back
              </button>
            ) : null}
            <button
              ref={nextRef}
              type="button"
              onClick={onNext}
              className="h-10 px-5 bg-black text-white text-[10px] font-sans font-black uppercase tracking-widest hover:bg-accent transition-colors"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </>,
    document.body
  );
}
