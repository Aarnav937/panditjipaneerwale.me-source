import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {selectComposition} from '@remotion/renderer';

export const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const gl = process.env.REMOTION_GL || 'angle';

export async function prepare(slug, extra = {}) {
  const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});
  const inputProps = {slug, captions: true, audio: true, ...extra};
  const composition = await selectComposition({serveUrl, id: 'Short', inputProps, chromiumOptions: {gl}});
  return {serveUrl, composition, inputProps};
}

export function slugFrom(arg) {
  if (!arg) throw new Error('usage: npm run <cmd> -- <slug>   (folder in public/stories/)');
  return path.basename(arg.replace(/\/$/, ''));
}
