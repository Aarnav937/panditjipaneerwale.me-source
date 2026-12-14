// QA stills for a character film: frames at the given seconds (default: a spread) + contact sheet.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {renderStill} from '@remotion/renderer';
import {prepare, root, gl, slugFrom} from './lib.mjs';

const slug = slugFrom(process.argv[2]);
const secs = (process.argv[3] || '2,5,6.9,8.5,11.5,14.8,17.6,20.4,21.8,24.5,26.8,29,33').split(',').map(Number);
const {serveUrl, composition, inputProps} = await prepare(slug);
const dir = path.join(root, 'stills', slug);
fs.rmSync(dir, {recursive: true, force: true});
fs.mkdirSync(dir, {recursive: true});
let i = 0;
for (const s of secs) {
  const frame = Math.min(composition.durationInFrames - 1, Math.round(s * composition.fps));
  const out = path.join(dir, `s-${String(++i).padStart(2, '0')}.jpg`);
  await renderStill({serveUrl, composition, inputProps, frame, output: out, imageFormat: 'jpeg', jpegQuality: 85, scale: 0.5, chromiumOptions: {gl}});
  console.log(`${s}s -> ${path.relative(root, out)}`);
}
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(dir, 's-%02d.jpg'), '-vf', `scale=270:-1,tile=7x${Math.ceil(secs.length / 7)}:padding=6:color=0x111111`, '-frames:v', '1', path.join(dir, 'sheet.jpg')]);
console.log('sheet ->', path.relative(root, path.join(dir, 'sheet.jpg')));
