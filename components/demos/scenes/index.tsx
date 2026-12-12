import type { ComponentType } from 'react';
import type { DemoId } from '@/lib/demos';

/**
 * The scenes, loaded on demand so the demo dialog costs nothing until a scene is
 * actually shown. The player waits for the import before it mounts the scene's
 * timeline, so every animation in it starts on the same frame (next/dynamic
 * would mount the timeline first and fill it in later, leaving the two apart).
 */
const LOADERS: Record<DemoId, () => Promise<{ default: ComponentType }>> = {
  search: () => import('./SearchScene'),
  graph: () => import('./GraphScene'),
  outline: () => import('./OutlineScene'),
  gaps: () => import('./GapsScene'),
  defence: () => import('./DefenceScene'),
  collaborate: () => import('./CollaborateScene'),
};

const loaded = new Map<DemoId, ComponentType>();

export function getLoadedScene(id: DemoId): ComponentType | null {
  return loaded.get(id) ?? null;
}

export function loadScene(id: DemoId): Promise<ComponentType> {
  const hit = loaded.get(id);
  if (hit) return Promise.resolve(hit);
  return LOADERS[id]().then((m) => {
    loaded.set(id, m.default);
    return m.default;
  });
}
