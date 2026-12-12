import { tourBus } from '@/components/graph/tourBus';

/**
 * The product tour, in order. Each step points at a real element marked with
 * `data-tour="<target>"`, on the route given (the tour navigates there first).
 *
 * The order follows the actual research workflow — choose a project, find
 * papers, keep them, see how they connect, plan, find gaps, prepare to defend,
 * bring others in — and each body says how the step connects to the one before,
 * because that connection is what a new user can't see from the sidebar alone.
 */
export type TourStep = {
  id: string;
  /** Route the step lives on; omitted = stay on the current page. */
  route?: string;
  /** `data-tour` value of the element to spotlight. */
  target: string;
  /** CSS selector that replaces `target` when one `data-tour` name isn't specific enough. */
  selector?: string;
  /**
   * CSS selector for the bright area, when it should be larger than the ringed
   * element (so a card or lines that appear around the target stay readable).
   */
  hole?: string;
  title: string;
  body: string;
  /** Section label shown on the card; `leave` runs when the tour moves out of a group. */
  group?: string;
  /** Which side of the target the card prefers; it falls back to wherever fits. */
  side?: 'left' | 'right' | 'top' | 'bottom';
  /** What the step needs on screen before it can be shown. */
  needs?: 'data' | 'selection' | 'desktop';
  /**
   * `empty`: skip when the library has no papers. `mobile`: skip below 640px.
   * `missing`: skip when the target never shows up (no wait for the full timeout).
   */
  skipIf?: 'empty' | 'mobile' | 'missing';
  /** The inverse of `skipIf: 'empty'`: only for a library with no papers. */
  showIf?: 'empty';
  /** Bridge actions into the page, run once the step is on screen (see graphEnter). */
  enter?: () => void;
  leave?: () => void;
  /** The last step: lists the demo videos and offers to open them. */
  kind?: 'demos';
  /** An optional shortcut in the card; ends the tour and goes there. */
  cta?: { label: string; href: string };
  /** The target sits in the sidebar, which is a drawer below the lg breakpoint. */
  inSidebar?: boolean;
  /** Clicking the highlighted element also moves the tour on. */
  advanceOnClick?: boolean;
  /** Highlight only: a clear layer over the target stops clicks reaching it. */
  lock?: boolean;
};

const GRAPH = 'Knowledge graph';
const NODE_SELECTOR = '[data-tour="graph-node"][data-tour-demo]';
const CANVAS_SELECTOR = '[data-tour="graph-canvas"]';

/**
 * Every graph step sets the whole state it needs on entry (timeline view plus an
 * explicit pin or no pin), so Back and Next land in the same place every time.
 */
const graphEnter = (pin: boolean) => () => {
  tourBus.emit('graph:view', 'timeline');
  if (!pin) tourBus.emit('graph:select', null);
  // Keep a paper the reader pinned themselves; otherwise pin the demo paper.
  else if (!document.querySelector('[data-tour="graph-panel"]')) tourBus.emit('graph:select', 'demo');
};

/** Hands the graph back as the reader had it. */
const graphLeave = () => {
  tourBus.emit('graph:select', null);
  tourBus.emit('graph:view', 'restore');
};

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'project',
    group: 'Your thesis',
    target: 'project-switcher',
    title: 'Your thesis lives here',
    body: 'Everything you save belongs to a project. Switch between theses or start a new one from this menu.',
  },
  {
    id: 'nav-search',
    group: 'Find papers',
    route: '/dashboard',
    target: 'nav-search',
    inSidebar: true,
    advanceOnClick: true,
    title: 'Start by finding papers',
    body: 'Search covers eight academic databases at once, including Semantic Scholar, OpenAlex and arXiv. Click Search to go there.',
  },
  {
    id: 'search-box',
    group: 'Find papers',
    route: '/search',
    target: 'paper-search',
    title: 'Type your topic',
    body: 'Results from every source arrive in one deduplicated list. Save the papers that matter and they go straight into your library.',
  },
  {
    id: 'nav-library',
    group: 'Your library',
    route: '/search',
    target: 'nav-library',
    inSidebar: true,
    advanceOnClick: true,
    title: 'Everything you saved',
    body: 'My Library holds every paper you keep. Track what you have read, and ask how any paper fits your thesis.',
  },

  // --- Knowledge graph ---------------------------------------------------
  {
    id: 'graph-map',
    group: GRAPH,
    route: '/graph',
    target: 'graph-canvas',
    skipIf: 'empty',
    needs: 'data',
    side: 'bottom',
    enter: graphEnter(false),
    leave: graphLeave,
    title: 'Your map',
    body: 'Every saved paper is a circle, placed by the year it was published. Bigger circles have more citations, and the colour follows the year.',
  },
  {
    // Sits right after the first graph step so that, when the library turns out
    // to be empty, skipping that step lands here.
    id: 'graph-empty',
    group: GRAPH,
    route: '/graph',
    target: 'graph-canvas',
    showIf: 'empty',
    cta: { label: 'Go to Search', href: '/search' },
    title: 'Your map fills in as you save papers',
    body: 'Save papers from Search and they appear here, placed by year and joined to the papers they build on. Next, the rest of the workspace.',
  },
  {
    id: 'graph-axis',
    group: GRAPH,
    route: '/graph',
    target: 'graph-axis',
    skipIf: 'empty',
    needs: 'data',
    side: 'top',
    enter: graphEnter(false),
    leave: graphLeave,
    title: 'Time runs left to right',
    body: 'Older papers sit on the left, newer ones on the right. Scroll to zoom and drag the background to pan, and the years follow along.',
  },
  {
    id: 'graph-hover',
    group: GRAPH,
    route: '/graph',
    target: 'graph-node',
    selector: NODE_SELECTOR,
    hole: CANVAS_SELECTOR,
    skipIf: 'empty',
    // No hover on a touch screen, so this step is for wide screens only.
    needs: 'desktop',
    side: 'bottom',
    enter: graphEnter(false),
    leave: graphLeave,
    title: 'Hover a paper to trace it',
    body: 'Move your mouse over the ringed paper. Lines light up from the work it cites to the work that cites it, and a card shows what it builds on.',
  },
  {
    id: 'graph-pin',
    group: GRAPH,
    route: '/graph',
    target: 'graph-node',
    selector: NODE_SELECTOR,
    hole: CANVAS_SELECTOR,
    skipIf: 'empty',
    needs: 'data',
    side: 'bottom',
    advanceOnClick: true,
    enter: graphEnter(false),
    leave: graphLeave,
    title: 'Click to pin it',
    body: 'Click the paper (tap it on a phone) to pin it. Its details open on the right and stay put while you look around the map.',
  },
  {
    id: 'graph-relations',
    group: GRAPH,
    route: '/graph',
    target: 'graph-relations',
    skipIf: 'empty',
    needs: 'selection',
    side: 'left',
    enter: graphEnter(true),
    leave: graphLeave,
    title: 'Read the relationships',
    body: 'Builds on, built on by, close in meaning, shared authors. Click a chip to show or hide that kind of link, or click a name to jump to that paper.',
  },
  {
    id: 'graph-story',
    group: GRAPH,
    route: '/graph',
    target: 'graph-story',
    skipIf: 'empty',
    needs: 'selection',
    side: 'top',
    enter: graphEnter(true),
    leave: graphLeave,
    title: 'Follow the story',
    body: 'The sentence under the map tells the pinned paper’s story in words. Hover a name in it to see that link on the map, or click one to pin that paper.',
  },
  {
    id: 'graph-better',
    group: GRAPH,
    route: '/graph',
    target: 'graph-better',
    skipIf: 'missing',
    needs: 'selection',
    side: 'left',
    lock: true,
    enter: graphEnter(true),
    leave: graphLeave,
    title: 'Better or newer work',
    body: 'For a pinned paper, ThesisMaps can look up newer or stronger work on the same question. It only runs when you press the button, so nothing is checked until you ask.',
  },
  {
    id: 'graph-controls',
    group: GRAPH,
    route: '/graph',
    target: 'graph-controls',
    skipIf: 'empty',
    needs: 'data',
    side: 'left',
    enter: graphEnter(false),
    leave: graphLeave,
    title: 'Change the view',
    body: 'Switch between the timeline and clusters of papers close in meaning, and choose what size and colour show. Fit view recentres the map.',
  },

  {
    id: 'nav-outline',
    group: 'Plan and defend',
    route: '/graph',
    target: 'nav-outline',
    inSidebar: true,
    title: 'Plan your chapters',
    body: 'Build your outline and attach papers to each section. Coverage shows which sections still need sources.',
  },
  {
    id: 'nav-gaps',
    group: 'Plan and defend',
    target: 'nav-gaps',
    inSidebar: true,
    title: 'Find your contribution',
    body: 'Research Gaps groups your library by topic and flags areas few papers address: candidate gaps for your own work.',
  },
  {
    id: 'nav-defence',
    group: 'Plan and defend',
    target: 'nav-defence',
    inSidebar: true,
    title: 'Prepare for your viva',
    body: 'Defence Ready drafts likely examiner questions and counter-arguments from the papers in your library.',
  },
  {
    id: 'nav-collaborate',
    group: 'Collaborate',
    target: 'nav-collaborate',
    inSidebar: true,
    title: 'Bring your supervisor in',
    body: 'Invite collaborators to view your project and leave comments.',
  },
  {
    id: 'replay',
    group: 'Finish',
    kind: 'demos',
    target: 'tour-replay',
    title: "That's the tour",
    body: 'You can replay this tour, or watch short demos of each feature, any time from here.',
  },
];
