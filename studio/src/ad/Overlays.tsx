import React, {useMemo} from 'react';
import {AbsoluteFill, Easing, interpolate, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {SANS, SERIF} from './fonts';
import type {AdWords} from './types';

// ---------- cinematic grade: warm soft-light, vignette, film grain ----------
export const Grade: React.FC = () => {
  const frame = useCurrentFrame();
  const tile = frame % 4;
  const ox = Math.floor(random(`gx${frame}`) * 512);
  const oy = Math.floor(random(`gy${frame}`) * 512);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(255,170,90,0.10), rgba(255,120,40,0.06))', mixBlendMode: 'soft-light'}} />
      <AbsoluteFill style={{background: 'radial-gradient(85% 65% at 50% 46%, rgba(0,0,0,0) 55%, rgba(12,3,2,0.55) 100%)'}} />
      <AbsoluteFill
        style={{
          backgroundImage: `url(${staticFile(`pjp/grain${tile}.png`)})`,
          backgroundPosition: `${ox}px ${oy}px`,
          mixBlendMode: 'overlay',
          opacity: 0.07,
        }}
      />
    </AbsoluteFill>
  );
};

// ---------- steam: soft rising wisps from given sources ----------
export const Steam: React.FC<{sources: [number, number, number][]}> = ({sources}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const puffs: React.ReactNode[] = [];
  sources.forEach(([x, y, s], si) => {
    for (let i = 0; i < 9; i++) {
      const life = 2.6 + random(`l${si}${i}`) * 1.4;
      const ph = ((t + random(`p${si}${i}`) * life) % life) / life; // 0..1
      const sway = Math.sin(t * 1.3 + i * 1.7 + si) * 40 * s * ph;
      const size = (90 + 220 * ph) * s;
      const a = Math.sin(Math.PI * ph) * 0.22;
      puffs.push(
        <div
          key={`${si}-${i}`}
          style={{
            position: 'absolute',
            left: x + sway + (random(`x${si}${i}`) - 0.5) * 60 * s - size / 2,
            top: y - ph * 520 * s - size / 2,
            width: size,
            height: size * 1.3,
            borderRadius: '50%',
            background: `radial-gradient(closest-side, rgba(255,250,240,${a}), rgba(255,250,240,0))`,
          }}
        />,
      );
    }
  });
  return <AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'screen'}}>{puffs}</AbsoluteFill>;
};

// ---------- small title on a shot ----------
export const Label: React.FC<{text: string}> = ({text}) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [4, 18], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <div style={{position: 'absolute', top: 190, width: '100%', textAlign: 'center', opacity: t, transform: `translateY(${(1 - t) * 24}px)`}}>
      <div style={{fontFamily: SERIF, fontStyle: 'italic', fontWeight: 600, fontSize: 70, color: '#FFE2B0', textShadow: '0 4px 24px rgba(0,0,0,0.6)'}}>{text}</div>
      <div style={{width: 160 * t, height: 3, margin: '18px auto 0', background: 'linear-gradient(90deg, transparent, #E9C46A, transparent)'}} />
    </div>
  );
};

export const Tag: React.FC<{text: string}> = ({text}) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [6, 20], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', top: 120, width: '100%', display: 'flex', justifyContent: 'center', opacity: t}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 14, background: 'rgba(20,6,4,0.55)', border: '1.5px solid rgba(233,196,106,0.6)', borderRadius: 40, padding: '12px 30px', color: '#FFE7C2', fontFamily: SANS, fontSize: 34, letterSpacing: 1}}>
        <svg width={30} height={30} viewBox="0 0 24 24"><path fill="#E9C46A" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" /></svg>
        {text}
      </div>
    </div>
  );
};

// ---------- Hinglish captions: 1-3 words per card, synced to the voice ----------
interface Chunk {text: string; start: number; end: number}
export function chunk(words: AdWords['words']): Chunk[] {
  const out: Chunk[] = [];
  let cur: AdWords['words'] = [];
  const flush = () => {
    if (cur.length) out.push({text: cur.map((w) => w.text).join(' '), start: cur[0].start, end: cur[cur.length - 1].end});
    cur = [];
  };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (cur.length && cur[0].line !== w.line) flush();
    cur.push(w);
    const len = cur.map((x) => x.text).join(' ').length;
    const n = words[i + 1];
    if (/[.,!?;:]$/.test(w.text) || cur.length >= 3 || (cur.length >= 2 && len >= 9) || (n && n.text.length + len > 15)) flush();
  }
  flush();
  return out;
}

export const Captions: React.FC<{words: AdWords['words']; hideFrom?: number}> = ({words, hideFrom}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const chunks = useMemo(() => chunk(words), [words]);
  if (hideFrom !== undefined && frame >= hideFrom) return null;
  const t = frame / fps;
  let cur: Chunk | null = null;
  let since = 0;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const next = chunks[i + 1];
    const until = next ? Math.min(next.start, c.end + 0.5) : c.end + 0.4;
    if (t >= c.start - 0.03 && t < until) {
      cur = c;
      since = t - c.start;
    }
  }
  if (!cur) return null;
  const pop = interpolate(since, [0, 0.1], [0.92, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div style={{position: 'absolute', top: 1270, width: '100%', textAlign: 'center', transform: `scale(${pop})`}}>
      <span
        style={{
          fontFamily: SANS,
          fontWeight: 800,
          fontSize: 78,
          color: '#FFFFFF',
          WebkitTextStroke: '9px rgba(25,6,3,0.9)',
          paintOrder: 'stroke fill',
          textShadow: '0 6px 18px rgba(0,0,0,0.5)',
          letterSpacing: 0.5,
        }}
      >
        {cur.text.replace(/[.,]$/, '')}
      </span>
    </div>
  );
};
