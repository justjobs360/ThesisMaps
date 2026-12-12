/**
 * Lit-line colour by year: light grey for the oldest work, darkening to grey,
 * then into light blue, the brand blue and deep navy for the newest. Each lit
 * citation line is a gradient from the cited paper's year to the citing paper's, so a
 * line's colour shows how far forward in time it reaches.
 */
export const LINE_STOPS: [number, [number, number, number]][] = [
  [2014, [0xd4, 0xd6, 0xdb]],
  [2017, [0x86, 0x8b, 0x94]],
  [2019, [0x7f, 0xb2, 0xff]],
  [2022, [0x00, 0x66, 0xff]],
  [2026, [0x0a, 0x1f, 0x3d]],
];

const RAMP_START = LINE_STOPS[0]![0];
const RAMP_END = LINE_STOPS[LINE_STOPS.length - 1]![0];

/** The ramp at a position expressed in ramp years (2014..2026). */
function rampAt(rampYear: number): string {
  const y = Math.min(RAMP_END, Math.max(RAMP_START, rampYear));
  let i = 0;
  while (i < LINE_STOPS.length - 2 && y > LINE_STOPS[i + 1]![0]) i++;
  const [y0, c0] = LINE_STOPS[i]!;
  const [y1, c1] = LINE_STOPS[i + 1]!;
  const t = (y - y0) / (y1 - y0);
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(c0[0], c1[0])}, ${mix(c0[1], c1[1])}, ${mix(c0[2], c1[2])})`;
}

/** The same ramp stretched over a library's own year range, oldest to newest. */
export function lineColorFor(year: number, range: { min: number; max: number }): string {
  const span = range.max - range.min;
  const t = span > 0 ? Math.min(1, Math.max(0, (year - range.min) / span)) : 1;
  return rampAt(RAMP_START + t * (RAMP_END - RAMP_START));
}

/** The homepage's fixed 2014-2026 range. */
export function lineColor(year: number): string {
  return rampAt(year);
}
