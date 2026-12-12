/**
 * The demo catalogue: short videos that explain one feature each. Shown in the
 * demo dialog (components/demos) from the end of the product tour, the top bar's
 * user menu, Settings and empty states.
 *
 * Each demo always has a self-playing animated scene (`id` selects it in
 * components/demos/scenes). A real screen recording is optional: add `recording`
 * only once the files exist in public/demos (scripts/record-demos.mjs makes
 * them), and the dialog then offers an "Animated" / "Real app" switch.
 */

export type DemoId = 'search' | 'graph' | 'outline' | 'gaps' | 'defence' | 'collaborate';

export type DemoRecording = {
  mp4: string;
  webm?: string;
  poster?: string;
};

export type Demo = {
  id: DemoId;
  title: string;
  /** One plain sentence: what the viewer will learn. */
  blurb: string;
  /** Approximate length of the animated scene, for the progress bar. */
  durationSec: number;
  recording?: DemoRecording;
};

export const DEMOS: readonly Demo[] = [
  {
    id: 'search',
    title: 'Find and save papers',
    blurb: 'Search eight databases at once and save the good ones to your library.',
    durationSec: 18,
  },
  {
    id: 'graph',
    title: 'Read your knowledge graph',
    blurb: 'See who builds on whom, which papers say the same thing, and who wrote together.',
    durationSec: 24,
  },
  {
    id: 'outline',
    title: 'Build your outline',
    blurb: 'Add papers from your library to each chapter and watch coverage fill in.',
    durationSec: 18,
  },
  {
    id: 'gaps',
    title: 'Find the gaps',
    blurb: 'Cluster your library and surface what nobody has written yet.',
    durationSec: 16,
  },
  {
    id: 'defence',
    title: 'Prepare your defence',
    blurb: 'Rehearse the questions your examiners are likely to ask.',
    durationSec: 16,
  },
  {
    id: 'collaborate',
    title: 'Work with your supervisor',
    blurb: 'Share a project and discuss papers in comments.',
    durationSec: 14,
  },
];

export function getDemo(id: DemoId): Demo {
  return DEMOS.find((d) => d.id === id) ?? DEMOS[0]!;
}
