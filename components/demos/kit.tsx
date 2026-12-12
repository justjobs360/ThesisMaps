import React from 'react';
import { Check } from 'lucide-react';

/**
 * Shared pieces of the self-playing product scenes: the homepage phone showcase
 * (components/marketing/MobileShowcase.tsx, which runs on the global `ms-*`
 * loops) and the demo player's scenes (components/demos/scenes, which run on the
 * `d-*` timeline in ./demos.css).
 *
 * Nothing in here keeps state. Every movement is a CSS animation on opacity or
 * transform, so React renders a scene once and the compositor plays it.
 */

/** The dark panel that reports progress, Mendit-style, in the site's black and blue. */
export function StatusPanel({
  title,
  lines,
  inline = false,
  steps = ['ms-at-20', 'ms-at-35', 'ms-at-50'],
}: {
  title: string;
  lines: string[];
  /** Sit in the flow (above the content) instead of floating over it. */
  inline?: boolean;
  /** Animation class for each line; defaults to the phone showcase's 9s loop. */
  steps?: string[];
}) {
  return (
    <div className={`${inline ? 'relative mb-2 ml-auto' : 'absolute top-3 right-3'} z-20 w-[188px] bg-black text-white p-3 shadow-[4px_4px_0_#0066FF]`}>
      <p className="flex items-center gap-2 text-[11px] font-sans font-bold">
        <span className="ms-blink inline-block w-1.5 h-1.5 bg-accent" aria-hidden />
        {title}
      </p>
      <ul className="mt-2 ml-[3px] pl-3 border-l border-white/20 space-y-1.5">
        {lines.map((l, i) => (
          <li key={l} className={`ms-anim ${steps[i] ?? 'ms-at-50'} flex items-center gap-1.5 text-[10.5px] font-sans text-white/80`}>
            <Check size={11} strokeWidth={3} className="text-accent shrink-0" />
            {l}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** App-window chrome around each scene: the wordmark and where in the app we are. */
export function Frame({
  label,
  children,
  flat = false,
  className = '',
}: {
  label: string;
  children: React.ReactNode;
  /** Drop the offset shadow, for a frame that fills its stage. */
  flat?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative bg-white border-2 border-black overflow-hidden ${flat ? '' : 'shadow-impact'} ${className}`}>
      <div className="h-8 px-3 flex items-center border-b-2 border-black">
        <span className="font-serif text-[13px] text-black tracking-tight">
          ThesisMaps<span className="text-accent">.</span>
        </span>
        <span className="ml-2 text-[9px] font-sans font-black uppercase tracking-[0.2em] text-black/40">/ {label}</span>
      </div>
      {children}
    </div>
  );
}

const POINTER_PATH = 'M4 2 L4 19 L8.5 14.5 L11.5 21 L14.5 19.6 L11.6 13.3 L18 13.3 Z';

/** The pointer glyph. Its tip sits at (3.7, 1.8) in a 22px box. */
function PointerGlyph({ className }: { className?: string }) {
  return (
    <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" className={className}>
      <path d={POINTER_PATH} fill="#000" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/** The phone showcase's pointer: glides to the Save button on the 9s `ms-*` loop. */
export function Cursor({ className = 'ms-anim ms-cursor absolute z-10 -right-1 top-2 drop-shadow-[2px_2px_0_rgba(0,0,0,0.25)]' }: { className?: string }) {
  return <PointerGlyph className={className} />;
}

/* ------------------------------------------------------------------------- *
 * Demo scenes. Timing is a fraction of the loop (`--demo-d`), set per element:
 * `at(0.3)` starts 30% of the way through. See demos.css for the d-* classes.
 * ------------------------------------------------------------------------- */

/** Design canvas every scene is authored on; the player scales it to fit. */
export const CANVAS = { w: 800, h: 450 } as const;

/** Start an animation at `pct` percent of the loop, optionally lasting `len` seconds. */
export function at(pct: number, len?: number): React.CSSProperties {
  return { '--at': pct / 100, ...(len != null ? { '--len': `${len}s` } : {}) } as React.CSSProperties;
}

export type PointerMove = {
  /** Percent of the loop the glide starts. */
  at: number;
  /** Seconds the glide lasts. */
  len?: number;
  /** Where it ends, in canvas pixels. */
  to: [number, number];
};

/**
 * An animated mouse pointer. It appears at `from`, glides through `moves` in
 * order, presses at each `presses` time and leaves at `hideAt`. Each glide is its
 * own nested element translating by the difference, so the whole path is plain
 * CSS transforms.
 */
export function Pointer({
  from,
  moves,
  presses = [],
  showAt,
  hideAt,
}: {
  from: [number, number];
  moves: PointerMove[];
  presses?: number[];
  showAt: number;
  hideAt?: number;
}) {
  let prev = from;
  const deltas = moves.map((m) => {
    const d = [m.to[0] - prev[0], m.to[1] - prev[1]] as const;
    prev = m.to;
    return d;
  });

  let inner: React.ReactNode = <PointerGlyph className="block drop-shadow-[2px_2px_0_rgba(0,0,0,0.25)]" />;
  for (let i = presses.length - 1; i >= 0; i--) {
    inner = (
      <span className="d-press block w-[22px] h-[22px]" style={at(presses[i]!, 0.3)}>
        {inner}
      </span>
    );
  }
  for (let i = moves.length - 1; i >= 0; i--) {
    const m = moves[i]!;
    const d = deltas[i]!;
    inner = (
      <span className="d-move block w-[22px] h-[22px]" style={{ ...at(m.at, m.len ?? 1.2), '--dx': `${d[0]}px`, '--dy': `${d[1]}px` } as React.CSSProperties}>
        {inner}
      </span>
    );
  }

  const show = (
    <span className="d-fade block" style={at(showAt, 0.3)}>
      {hideAt != null ? (
        <span className="d-off block" style={at(hideAt, 0.3)}>
          {inner}
        </span>
      ) : (
        inner
      )}
    </span>
  );
  // The tip of the glyph is 4px / 2px in from the box, so nudge it onto the point.
  return (
    <span aria-hidden className="d-cursor pointer-events-none absolute z-40 block" style={{ left: from[0] - 4, top: from[1] - 2 }}>
      {show}
    </span>
  );
}

/** Text that types itself in (a clip reveal, in `chars` steps) between two moments of the loop. */
export function Typed({ text, from, to, className = '' }: { text: string; from: number; to: number; className?: string }) {
  return (
    <span
      className={`d-type inline-block whitespace-nowrap ${className}`}
      style={{ '--at': from / 100, '--span': (to - from) / 100, '--chars': text.length } as React.CSSProperties}
    >
      {text}
    </span>
  );
}

const TAG_TONE = {
  ink: 'bg-black text-white',
  accent: 'bg-accent text-white',
  danger: 'bg-danger text-white',
  line: 'bg-white text-black border border-black',
} as const;

/** A small uppercase pill: a source, a role, a kind of question. */
export function Tag({ tone = 'ink', children, className = '' }: { tone?: keyof typeof TAG_TONE; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center px-1.5 h-[18px] text-[9px] leading-none font-sans font-black uppercase tracking-widest ${TAG_TONE[tone]} ${className}`}>
      {children}
    </span>
  );
}

/** Small uppercase label used above groups, as on the app's own pages. */
export function Eyebrow({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <p className={`text-[9px] leading-none font-sans font-black uppercase tracking-[0.2em] text-black/45 ${className}`}>{children}</p>;
}

/** A scene's window: fills the design canvas; its body is a fixed 414px under the 32px title bar. */
export function SceneFrame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Frame label={label} flat className="absolute inset-0">
      <div className="relative h-[414px]">{children}</div>
    </Frame>
  );
}

/** Canvas coordinates of a point given in the scene body's own coordinates. */
export const body = (x: number, y: number): [number, number] => [x + 2, y + 34];
