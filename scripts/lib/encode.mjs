// ffmpeg/ffprobe wrappers: raw Playwright webm -> mp4 (H.264), webm (VP9), poster jpg.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { join } from 'node:path';

const run = (bin, args) => execFileSync(bin, args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).toString();

export function assertFfmpeg() {
  try {
    run('ffmpeg', ['-version']);
    run('ffprobe', ['-version']);
  } catch {
    throw new Error('ffmpeg/ffprobe not found on PATH. Install ffmpeg (e.g. `winget install Gyan.FFmpeg`) and retry.');
  }
}

export function durationOf(file) {
  const out = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]);
  return parseFloat(out) || 0;
}

/** Encode `raw` into outDir/<id>.{mp4,webm,jpg}. Returns the three paths. */
export function encode(raw, outDir, id, { fps = 30, trim = 0.4 } = {}) {
  const mp4 = join(outDir, `${id}.mp4`);
  const webm = join(outDir, `${id}.webm`);
  const jpg = join(outDir, `${id}.jpg`);
  // Trim the load flash, normalise to 1280x720 (scale up + centre crop) at a steady frame rate.
  const vf = `fps=${fps},scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720`;
  const input = ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(trim), '-i', raw, '-an', '-vf', vf];
  run('ffmpeg', [...input, '-c:v', 'libx264', '-crf', '26', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
  run('ffmpeg', [...input, '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', '-row-mt', '1', webm]);
  run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-ss', '1.5', '-i', mp4, '-frames:v', '1', '-q:v', '3', jpg]);
  return { mp4, webm, jpg };
}

export const sizeOf = (f) => statSync(f).size;
