/**
 * A tiny typed emitter so the product tour can drive the knowledge graph without
 * either importing the other. The tour emits; KnowledgeGraph subscribes in an
 * effect (and unsubscribes on unmount). With no tour running nothing is emitted,
 * and an event with no subscriber is dropped, so it is safe anywhere.
 */
export type TourBusEvents = {
  /** Pin a paper by id, `'demo'` for the most-cited one, or `null` to unpin. */
  'graph:select': string | null;
  /**
   * Switch layout. `'restore'` puts back whatever the reader had before the tour
   * first changed it (the graph remembers it) and is a no-op if the tour never did.
   */
  'graph:view': 'timeline' | 'cluster' | 'restore';
  /** Hover a paper (id, or `'demo'`) as if the pointer were on it; `null` lets go. */
  'graph:hover': string | null;
};

type Handler<K extends keyof TourBusEvents> = (payload: TourBusEvents[K]) => void;

// Keyed by event name; each set only ever holds handlers for that event, which the
// typed on()/emit() below guarantee, so the storage itself can stay loosely typed.
const handlers: Partial<Record<keyof TourBusEvents, Set<Handler<never>>>> = {};

export const tourBus = {
  on<K extends keyof TourBusEvents>(event: K, handler: Handler<K>): () => void {
    const set = (handlers[event] ??= new Set()) as unknown as Set<Handler<K>>;
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  },
  emit<K extends keyof TourBusEvents>(event: K, payload: TourBusEvents[K]): void {
    (handlers[event] as Set<Handler<K>> | undefined)?.forEach((h) => h(payload));
  },
};
