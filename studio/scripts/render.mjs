// Render out/<slug>.mp4 (H.264 CRF 18, 1080x1920, 30 fps), then loudness-normalise to -14 LUFS / -1.5 dBTP.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync, spawnSync} from 'node:child_process';
import {renderMedia} from '@remotion/renderer';
import {prepare, root, gl, slugFrom} from './lib.mjs';

const slug = slugFrom(process.argv[2]);
const scale = Number(process.env.SCALE || 1);
const {serveUrl, composition, inputProps} = await prepare(slug);
fs.mkdirSync(path.join(root, 'out'), {recursive: true});
const raw = path.join(root, 'out', `${slug}.raw.mp4`);
const out = path.join(root, 'out', `${slug}.mp4`);
let last = -1;
const t0 = Date.now();
await renderMedia({
  serveUrl, composition, inputProps, codec: 'h264', crf: 18, pixelFormat: 'yuv420p', outputLocation: raw, scale,
  concurrency: Number(process.env.CONCURRENCY || Math.max(1, os.cpus().length - 1)),
  chromiumOptions: {gl}, timeoutInMilliseconds: 120000,
  onProgress: ({progress}) => {
    const p = Math.floor(progress * 20);
    if (p !== last) { last = p; process.stdout.write(`\r${slug}: ${Math.round(progress * 100)}%  (${((Date.now() - t0) / 1000).toFixed(0)}s)`); }
  },
});
console.log('');
// two-pass loudnorm
const pass1 = spawnSync('ffmpeg', ['-hide_banner', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], {encoding: 'utf8'}).stderr;
const probe = JSON.parse(pass1.slice(pass1.lastIndexOf('{'), pass1.lastIndexOf('}') + 1));
const af = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${probe.input_i}:measured_TP=${probe.input_tp}:measured_LRA=${probe.input_lra}:measured_thresh=${probe.input_thresh}:offset=${probe.target_offset}:linear=true`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-c:v', 'copy', '-af', af, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]);
fs.rmSync(raw);
console.log(`done -> ${path.relative(root, out)} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
