// One still per shot (~14 frames after the cut, so camera bursts have settled; STILL_AT=end for end-of-shot) + a contact sheet for QA.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {renderStill} from '@remotion/renderer';
import {prepare, root, gl, slugFrom} from './lib.mjs';
import {resolveShots} from '../src/engine/cues.js';

const slug = slugFrom(process.argv[2]);
const only = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
const {serveUrl, composition, inputProps} = await prepare(slug);
const {story, words, ad} = composition.props;
const fps = composition.fps;
// Ad composition: shots start on their script line; Short: resolve cue phrases
const shots = ad
  ? ad.shots.map((s, i) => {
      const startFrame = i === 0 ? 0 : Math.round(words.lines[s.line].start * fps);
      const next = ad.shots[i + 1];
      const endFrame = next ? Math.round(words.lines[next.line].start * fps) : composition.durationInFrames;
      return {index: i, startFrame, endFrame, at: `${s.kind} line ${s.line}`};
    })
  : resolveShots(story, words.words, fps, composition.durationInFrames);
const dir = path.join(root, 'stills', slug);
fs.mkdirSync(dir, {recursive: true});
for (const s of shots) {
  if (only && !only.includes(s.index + 1)) continue;
  // STILL_AT=end -> last frames of the shot (boards fully drawn, cues fired)
  const frame = process.env.STILL_AT === 'end' ? s.endFrame - 3 : Math.min(s.endFrame - 1, s.startFrame + Math.min(14, Math.floor((s.endFrame - s.startFrame) * 0.6)));
  const out = path.join(dir, `shot-${String(s.index + 1).padStart(2, '0')}.jpg`);
  await renderStill({serveUrl, composition, inputProps, frame, output: out, imageFormat: 'jpeg', jpegQuality: 85, scale: 0.5, chromiumOptions: {gl}});
  console.log(`shot ${s.index + 1} @${frame} "${s.at}" -> ${path.relative(root, out)}`);
}
if (!only) {
  const n = shots.length;
  const cols = 8;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(dir, 'shot-%02d.jpg'), '-vf', `scale=270:-1,tile=${cols}x${Math.ceil(n / cols)}:padding=6:color=0x111111`, '-frames:v', '1', path.join(dir, 'sheet.jpg')]);
  console.log('contact sheet ->', path.relative(root, path.join(dir, 'sheet.jpg')));
}
