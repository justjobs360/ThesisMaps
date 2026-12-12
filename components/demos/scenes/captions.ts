import type { DemoId } from '@/lib/demos';

/**
 * One line per step of each scene, shown under the stage. `at` is the percent of
 * the loop the step begins; it ends where the next begins, so the strip never
 * shows two at once. Keep these in step with the timings in the scene files.
 */
export type Caption = { at: number; text: string };

export const CAPTIONS: Record<DemoId, Caption[]> = {
  search: [
    { at: 0, text: 'Type a topic' },
    { at: 28, text: 'Search eight databases at once' },
    { at: 46, text: 'Matches from every source, merged into one list' },
    { at: 62, text: 'Save what looks useful' },
    { at: 78, text: 'It lands in your library' },
  ],
  graph: [
    { at: 0, text: 'Papers are placed by publication year' },
    { at: 30, text: 'Each line points back to the work a paper builds on' },
    { at: 46, text: 'Hover a paper to trace what it builds on and what builds on it' },
    { at: 64, text: 'Click to pin it and open its relations' },
    { at: 76, text: 'Names in the story are clickable too' },
  ],
  outline: [
    { at: 0, text: 'Lay out your thesis chapters' },
    { at: 20, text: 'Open a chapter' },
    { at: 40, text: 'Add papers from your library as evidence' },
    { at: 56, text: 'Coverage updates as evidence is linked' },
  ],
  gaps: [
    { at: 0, text: 'Analyze your saved library' },
    { at: 22, text: 'Papers are grouped into topic clusters' },
    { at: 50, text: 'The thinnest cluster is flagged as an opportunity' },
    { at: 68, text: 'Open a deep dive to see what is missing' },
  ],
  defence: [
    { at: 0, text: 'Your library is read for weak spots' },
    { at: 22, text: 'Likely viva questions, each with a suggested answer' },
    { at: 52, text: 'Challenges and contradicting findings from your own papers' },
  ],
  collaborate: [
    { at: 0, text: 'Invite your supervisor by email' },
    { at: 36, text: 'Choose editor or viewer, then send' },
    { at: 53, text: 'They join your project' },
    { at: 66, text: 'Comments on papers show up for everyone' },
  ],
};
