'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { DemoId } from '@/lib/demos';
import { DemoDialog } from './DemoDialog';

/**
 * Owns the open/closed state of the demo dialog so any part of the app (the tour's
 * last step, the top bar, Settings, empty states) can open it with
 * `useDemos().open('graph')`. Mounted once in app/(app)/layout.tsx, outside the
 * tour provider, so the tour can call it.
 *
 * The dialog itself lives in ./DemoDialog and renders above the tour overlay
 * (z-[90]); this file only holds the contract.
 */

type DemosContextValue = {
  /** Open the dialog, on a specific demo or (when omitted) the first. */
  open: (id?: DemoId) => void;
  close: () => void;
  isOpen: boolean;
};

const DemosContext = createContext<DemosContextValue | null>(null);

export function useDemos(): DemosContextValue {
  const ctx = useContext(DemosContext);
  if (!ctx) throw new Error('useDemos must be used within DemosProvider');
  return ctx;
}

export function DemosProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ id: DemoId | null } | null>(null);

  const open = useCallback((id?: DemoId) => setState({ id: id ?? null }), []);
  const close = useCallback(() => setState(null), []);
  const value = useMemo(() => ({ open, close, isOpen: state !== null }), [open, close, state]);

  return (
    <DemosContext.Provider value={value}>
      {children}
      <DemoDialog open={state !== null} initialId={state?.id ?? null} onClose={close} />
    </DemosContext.Provider>
  );
}
