import fs from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {selectComposition} from '@remotion/renderer';

export const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const gl = process.env.REMOTION_GL || 'angle';

export async function prepare(slug, extra = {}) {
  const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});
  const inputProps = {slug, captions: true, audio: true, ...extra};
  // public/toons/<slug> = character film ("Toon"); public/ads/<slug> = product ad (composition "Ad"); public/stories/<slug> = story short
  const id = fs.existsSync(path.join(root, 'public/toons', slug)) ? 'Toon' : fs.existsSync(path.join(root, 'public/ads', slug)) ? 'Ad' : 'Short';
  const composition = await selectComposition({serveUrl, id, inputProps, chromiumOptions: {gl}});
  return {serveUrl, composition, inputProps};
}

export function slugFrom(arg) {
  if (!arg) throw new Error('usage: npm run <cmd> -- <slug>   (folder in public/stories/ or public/ads/)');
  return path.basename(arg.replace(/\/$/, ''));
}
