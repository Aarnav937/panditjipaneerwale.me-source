import {Easing} from 'remotion';
import type {Look, Pose} from './rig';
import {REST} from './rig';

// --------------------------------------------------------------- the cast
export const PANDIT: Look = {
  id: 'pandit', skin: '#ecbd9c', hair: '#221a17', hairStyle: 'side', top: '#f5c518', topStyle: 'kurta',
  bottom: '#f3f0e8', shoe: '#f4f2ee', sleeves: 'full', moustache: '#3a2b24', trimMoustache: true,
  heavy: 0.45, stubble: '#4a3a32', tilak: true, glow: true, age: true, collar: 'band', sandals: true, watch: true, ring: true,
};
export const PRIYA: Look = {
  id: 'priya', skin: '#d29a72', hair: '#1d1412', hairStyle: 'bun', top: '#1f7a74', topStyle: 'kurti',
  bottom: '#efe6d6', shoe: '#7a3b2e', sleeves: 'full', dupatta: '#f2b84b', lips: '#a4434a',
};
export const KID: Look = {
  id: 'kid', skin: '#c99068', hair: '#1a1210', hairStyle: 'curly', top: '#f6c22e', topStyle: 'tee',
  bottom: '#3d5a8a', shoe: '#e04848', sleeves: 'short', child: true,
};
export const RIDER: Look = {
  id: 'rider', skin: '#b97c52', hair: '#1a1210', hairStyle: 'helmet', top: '#a8360a', topStyle: 'jacket',
  bottom: '#2f3640', shoe: '#222', sleeves: 'full',
};

// --------------------------------------------------------------- easing / keys
export const ease = Easing.inOut(Easing.cubic);
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** interpolate through [time, value] keys (times in frames) with an ease per segment */
export function kf(t: number, keys: [number, number][], e: (x: number) => number = ease): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1] = keys[i];
      return v0 + (v1 - v0) * e((t - t0) / Math.max(1e-6, t1 - t0));
    }
  }
  return keys[keys.length - 1][1];
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// deterministic noise
function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
export function noise(t: number, seed = 0) {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 57), hash(i + 1 + seed * 57), u) * 2 - 1;
}

/** natural blink: every ~2.5-4.5 s, 7 frames */
export function blink(frame: number, seed: number) {
  let t = 20 + Math.floor(hash(seed) * 60);
  let k = 0;
  while (t < frame + 10) {
    const d = frame - t;
    if (d >= 0 && d < 7) return Math.sin((d / 6) * Math.PI);
    t += 75 + Math.floor(hash(seed + ++k) * 60);
  }
  return 0;
}

/** idle: breathing bob, slight sway, micro head motion */
export function idle(frame: number, seed: number): Partial<Pose> {
  const t = frame / 30;
  return {
    bob: Math.sin(t * 2.2 + seed) * 1.6,
    head: noise(t * 0.6, seed) * 3,
    lean: noise(t * 0.4, seed + 3) * 1.5,
    shF: 6 + noise(t * 0.5, seed + 5) * 3,
    shB: -6 + noise(t * 0.5, seed + 7) * 3,
    look: 0.3 + noise(t * 0.35, seed + 9) * 0.4,
    blink: blink(frame, seed),
  };
}

/** walk cycle; phase in cycles */
export function walk(phase: number, amt = 1): Partial<Pose> {
  const a = phase * Math.PI * 2;
  const s = Math.sin(a);
  return {
    hipF: 24 * s * amt,
    hipB: -24 * s * amt,
    knF: (8 + Math.max(0, -Math.cos(a)) * 38) * amt,
    knB: (8 + Math.max(0, Math.cos(a)) * 38) * amt,
    shF: -20 * s * amt,
    shB: 20 * s * amt,
    elF: 18 * amt,
    elB: 18 * amt,
    bob: -Math.abs(Math.cos(a)) * 8 * amt + 4 * amt,
    lean: 4 * amt,
  };
}

/** run cycle (kid) */
export function run(phase: number, amt = 1): Partial<Pose> {
  const a = phase * Math.PI * 2;
  const s = Math.sin(a);
  return {
    hipF: 40 * s * amt,
    hipB: -40 * s * amt,
    knF: (20 + Math.max(0, -Math.cos(a)) * 70) * amt,
    knB: (20 + Math.max(0, Math.cos(a)) * 70) * amt,
    shF: -45 * s * amt,
    shB: 45 * s * amt,
    elF: 70 * amt,
    elB: 70 * amt,
    bob: -Math.abs(Math.cos(a)) * 18 * amt + 6 * amt,
    lean: 12 * amt,
  };
}

/** jump for joy */
export function jump(t: number): Partial<Pose> {
  // t: frames since start; 2 hops of 14 frames
  const c = (t % 16) / 16;
  const h = Math.sin(c * Math.PI);
  return {bob: -h * 70, knF: (1 - h) * 40, knB: (1 - h) * 40, hipF: (1 - h) * 20, hipB: (1 - h) * 10, shF: 160, shB: 150, elF: 10, elB: 10};
}

export function pose(...parts: Partial<Pose>[]): Pose {
  return Object.assign({}, REST, ...parts);
}

// --------------------------------------------------------------- voice
export interface ToonLine {text: string; start: number; end: number; who?: string}
export interface ToonWords {duration: number; words: {text: string; start: number; end: number; line: number}[]; lines: ToonLine[]; env?: number[]}

/** mouth openness for a character at a global frame (0 if someone else is talking) */
export function mouth(w: ToonWords, frame: number, who: string) {
  const t = frame / 30;
  const ln = w.lines.find((l) => t >= l.start - 0.02 && t <= l.end + 0.05);
  if (!ln || ln.who !== who || !w.env) return 0;
  const e = w.env[Math.min(w.env.length - 1, frame)] ?? 0;
  // add a little chatter so vowels read as syllables
  const chatter = 0.75 + 0.25 * Math.sin(frame * 1.9);
  return clamp01(Math.pow(e, 0.8) * 1.15 * chatter);
}
