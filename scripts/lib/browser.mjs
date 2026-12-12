// Browser discovery and the on-screen "fake cursor" injected into every page.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

/** Newest entry of `dir` whose name starts with `prefix`, or null. */
function newest(dir, prefix) {
  if (!existsSync(dir)) return null;
  const names = readdirSync(dir).filter((n) => n.startsWith(prefix));
  names.sort((a, b) => parseInt(b.split('-')[1], 10) - parseInt(a.split('-')[1], 10));
  return names[0] ? join(dir, names[0]) : null;
}

/**
 * Prefer the browser this Playwright version expects. If it was never downloaded,
 * reuse any Chromium already in the ms-playwright cache (e.g. from the Playwright
 * MCP) so `playwright install` isn't needed. Returns undefined to use the default.
 */
export function findChromium({ headed }) {
  try {
    if (existsSync(chromium.executablePath())) return undefined;
  } catch {
    /* fall through to the cache search */
  }
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH && process.env.PLAYWRIGHT_BROWSERS_PATH !== '0'
    ? process.env.PLAYWRIGHT_BROWSERS_PATH
    : join(process.env.LOCALAPPDATA || join(process.env.HOME || '', '.cache'), 'ms-playwright');
  const full = newest(cache, 'chromium-');
  if (full) {
    for (const rel of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium']) {
      if (existsSync(join(full, rel))) return join(full, rel);
    }
  }
  if (!headed) {
    const shell = newest(cache, 'chromium_headless_shell-');
    if (shell) {
      for (const rel of ['chrome-headless-shell-win64/chrome-headless-shell.exe', 'chrome-headless-shell-linux/chrome-headless-shell']) {
        if (existsSync(join(shell, rel))) return join(shell, rel);
      }
    }
  }
  return undefined;
}

/** Runs in the page: a 20px black ring that follows the mouse, plus a click ripple. */
function cursorOverlay() {
  const install = () => {
    if (document.getElementById('__demo-cursor')) return;
    const style = document.createElement('style');
    style.textContent = `
      #__demo-cursor{position:fixed;left:0;top:0;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;
        background:rgba(0,0,0,.85);border:2px solid #fff;box-shadow:0 0 0 1.5px #000;z-index:2147483647;pointer-events:none;
        opacity:0;transition:opacity .2s,transform .12s}
      #__demo-cursor.down{transform:scale(.7)}
      .__demo-ripple{position:fixed;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:3px solid #2563eb;
        z-index:2147483646;pointer-events:none;animation:__demo-ripple .55s ease-out forwards}
      @keyframes __demo-ripple{to{transform:scale(3.4);opacity:0}}`;
    document.head.appendChild(style);
    const dot = document.createElement('div');
    dot.id = '__demo-cursor';
    document.body.appendChild(dot);
    addEventListener('mousemove', (e) => {
      dot.style.opacity = '1';
      dot.style.left = e.clientX + 'px';
      dot.style.top = e.clientY + 'px';
    }, true);
    addEventListener('mousedown', (e) => {
      dot.classList.add('down');
      const r = document.createElement('div');
      r.className = '__demo-ripple';
      r.style.left = e.clientX + 'px';
      r.style.top = e.clientY + 'px';
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 600);
    }, true);
    addEventListener('mouseup', () => dot.classList.remove('down'), true);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', install);
  else install();
}

export async function addCursor(context) {
  await context.addInitScript(cursorOverlay);
}
