import { ACCENT, EASE, INK } from './graphTokens';

/** How often to label the axis so the labels never touch: every year, every 2nd or every 5th. */
export function pickLabelStep(pixelsPerYear: number): 1 | 2 | 5 {
  if (pixelsPerYear >= 34) return 1;
  if (pixelsPerYear >= 17) return 2;
  return 5;
}

/**
 * Year axis: one black rule, like every other divider on the page. Draws into an
 * SVG in screen pixels; the caller positions ticks (x) and the baseline (y).
 */
export function YearAxis({
  ticks,
  x0,
  x1,
  y,
  activeYear,
  opacity = 1,
  labelEvery = 1,
}: {
  ticks: { x: number; year: number }[];
  x0: number;
  x1: number;
  y: number;
  activeYear?: number | null;
  opacity?: number;
  /** Label only every n-th tick (ticks are all still drawn). */
  labelEvery?: number;
}) {
  return (
    <g aria-hidden style={{ opacity }}>
      <line x1={x0} x2={x1} y1={y} y2={y} stroke={INK} strokeWidth={2} />
      {ticks.map((t, i) => {
        const on = activeYear === t.year;
        // The active year is always labelled, even when thinned.
        const labelled = on || i % labelEvery === 0;
        return (
          <g key={t.year}>
            <line x1={t.x} x2={t.x} y1={y} y2={y + 6} stroke={INK} strokeWidth={2} />
            {labelled ? (
              <text
                x={t.x}
                y={y + 22}
                textAnchor="middle"
                fontSize={10}
                fontWeight={on ? 900 : 700}
                letterSpacing="0.1em"
                fill={on ? ACCENT : INK}
                fillOpacity={on ? 1 : 0.45}
                fontFamily="var(--font-dm-sans), system-ui, sans-serif"
                style={{ transition: `fill 300ms ${EASE}, fill-opacity 300ms ${EASE}` }}
              >
                {t.year}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}
