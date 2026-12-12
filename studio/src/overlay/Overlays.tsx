import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Word} from '../types';
import {fontFamily} from './font';

// ---------- captions: 1-2 words, hard swap, no bounce ----------
interface Chunk {text: string; start: number; end: number}
export function buildChunks(words: Word[]): Chunk[] {
  const chunks: Chunk[] = [];
  let i = 0;
  while (i < words.length) {
    const w = words[i];
    let text = w.text;
    let end = w.end;
    const n = words[i + 1];
    const endsClause = /[.,!?;:]$/.test(w.text);
    if (n && !endsClause && (w.end - w.start < 0.35 || (w.text + n.text).length <= 9) && (w.text + ' ' + n.text).length <= 13 && n.start - w.end < 0.25) {
      text += ' ' + n.text;
      end = n.end;
      i += 2;
    } else {
      i += 1;
    }
    chunks.push({text, start: w.start, end});
  }
  // merge chunks shorter than 0.18 s into the next one
  return chunks;
}

export const Captions: React.FC<{words: Word[]}> = ({words}) => {
  const frame = useCurrentFrame();
  const {fps, width} = useVideoConfig();
  const chunks = useMemo(() => buildChunks(words), [words]);
  const t = frame / fps;
  let cur: Chunk | null = null;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const next = chunks[i + 1];
    const until = next ? Math.min(next.start, c.end + 0.6) : c.end + 0.5;
    if (t >= c.start - 0.03 && t < until) cur = c;
  }
  if (!cur) return null;
  const k = width / 1080;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center'}}>
      <div
        style={{
          position: 'absolute',
          top: '68%',
          width: '100%',
          textAlign: 'center',
          fontFamily,
          fontWeight: 800,
          fontSize: 76 * k,
          color: '#ffffff',
          WebkitTextStroke: `${10 * k}px #111`,
          paintOrder: 'stroke fill',
          textShadow: `0 ${4 * k}px ${10 * k}px rgba(0,0,0,0.45)`,
          letterSpacing: 0.5,
          lineHeight: 1.1,
        }}
      >
        {cur.text}
      </div>
    </AbsoluteFill>
  );
};

// ---------- speed lines ----------
export const SpeedLines: React.FC<{seed: string}> = ({seed}) => {
  const frame = useCurrentFrame();
  const step = Math.floor(frame / 2);
  const lines = [];
  for (let i = 0; i < 26; i++) {
    const a = random(`${seed}a${i}${step}`) * Math.PI * 2;
    const r0 = 620 + random(`${seed}r${i}${step}`) * 260;
    const len = 160 + random(`${seed}l${i}${step}`) * 260;
    const cx = 540;
    const cy = 960;
    lines.push(<line key={i} x1={cx + Math.cos(a) * r0} y1={cy + Math.sin(a) * r0 * 1.6} x2={cx + Math.cos(a) * (r0 + len)} y2={cy + Math.sin(a) * (r0 + len) * 1.6} stroke="#ffffff" strokeOpacity={0.75} strokeWidth={6} strokeLinecap="round" />);
  }
  const op = interpolate(frame, [0, 4, 50, 60], [0, 1, 1, 0], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity: op}}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">{lines}</svg>
    </AbsoluteFill>
  );
};

export const Flash: React.FC = () => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [0, 5], [0.9, 0], {extrapolateRight: 'clamp'});
  return <AbsoluteFill style={{background: '#fff', opacity: op}} />;
};

export const Vignette: React.FC = () => (
  <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.35) 100%)'}} />
);

export const Lens: React.FC = () => (
  <AbsoluteFill>
    <svg viewBox="0 0 1080 1920" width="100%" height="100%">
      <defs>
        <mask id="lensmask">
          <rect width={1080} height={1920} fill="white" />
          <circle cx={540} cy={900} r={470} fill="black" />
        </mask>
      </defs>
      <rect width={1080} height={1920} fill="#111" mask="url(#lensmask)" />
      <circle cx={540} cy={900} r={470} fill="none" stroke="#2b2b2b" strokeWidth={16} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y], i) => (
        <path key={i} d={`M${540 + x * 300},${900 + y * 300 - y * 60} L${540 + x * 300},${900 + y * 300} L${540 + x * 300 - x * 60},${900 + y * 300}`} fill="none" stroke="#9cf2b0" strokeWidth={6} />
      ))}
    </svg>
  </AbsoluteFill>
);
