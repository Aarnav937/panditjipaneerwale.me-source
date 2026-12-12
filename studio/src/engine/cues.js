// @ts-check
// Shared by the Remotion bundle and the node scripts: turns "at" phrases into word indices / frames.
// "The voice is the clock": every shot, expression and SFX is pinned to a spoken word.

/** @param {string} s */
export const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * @param {{text:string,start:number,end:number}[]} words
 * @param {string} phrase
 * @param {number} from
 */
export function findCue(words, phrase, from = 0) {
  const toks = phrase.split(/\s+/).map(norm).filter(Boolean);
  if (!toks.length) throw new Error('Empty cue phrase');
  for (let i = from; i <= words.length - toks.length; i++) {
    let ok = true;
    for (let k = 0; k < toks.length; k++) {
      if (norm(words[i + k].text) !== toks[k]) { ok = false; break; }
    }
    if (ok) return i;
  }
  throw new Error(`Cue "${phrase}" not found after word #${from} ("${words[from]?.text}")`);
}

/**
 * @param {any} story
 * @param {{text:string,start:number,end:number}[]} words
 * @param {number} fps
 * @param {number} totalFrames
 */
export function resolveShots(story, words, fps, totalFrames) {
  let prev = 0;
  const shots = story.shots.map((/** @type {any} */ s, /** @type {number} */ i) => {
    const w = i === 0 ? 0 : findCue(words, s.at, prev);
    prev = w;
    const startFrame = i === 0 ? 0 : Math.max(0, Math.round(words[w].start * fps) - 2);
    return {...s, index: i, startWord: w, startFrame, endFrame: totalFrames};
  });
  for (let i = 0; i < shots.length - 1; i++) shots[i].endFrame = shots[i + 1].startFrame;
  for (const s of shots) {
    if (s.endFrame - s.startFrame < 6) throw new Error(`Shot ${s.index + 1} ("${s.at}") is shorter than 6 frames`);
  }
  return shots;
}

/**
 * Frame where a phrase is spoken, searching from a word index.
 * @param {{text:string,start:number,end:number}[]} words
 * @param {string} phrase
 * @param {number} from
 * @param {number} fps
 */
export function cueFrame(words, phrase, from, fps) {
  return Math.max(0, Math.round(words[findCue(words, phrase, from)].start * fps));
}
