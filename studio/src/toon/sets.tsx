import React from 'react';
import {random, staticFile} from 'remotion';
import {tone} from './rig';

// Environment pieces for the 2.5D film: all vector, softly lit, with depth
// layers that parallax against a camera and blur with distance.

export interface Cam {x: number; y: number; z: number}
export const CAM0: Cam = {x: 0, y: 0, z: 1};

/** transform for a layer at depth d (1 = subject plane, >1 = farther, <1 = nearer) */
export const at = (c: Cam, d: number) => {
  const z = 1 + (c.z - 1) / d;
  return `translate(540 960) scale(${z}) translate(${-540 - c.x / d} ${-960 - c.y / d})`;
};

export const Defs: React.FC = () => (
  <defs>
    <filter id="blur2"><feGaussianBlur stdDeviation="2" /></filter>
    <filter id="blur4"><feGaussianBlur stdDeviation="4" /></filter>
    <filter id="blur8"><feGaussianBlur stdDeviation="8" /></filter>
    <filter id="blur16"><feGaussianBlur stdDeviation="16" /></filter>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22" /></filter>
    <linearGradient id="steel" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#6f777d" />
      <stop offset="0.18" stopColor="#c9d0d5" />
      <stop offset="0.32" stopColor="#f6f8f9" />
      <stop offset="0.55" stopColor="#9aa3a9" />
      <stop offset="0.8" stopColor="#d8dde0" />
      <stop offset="1" stopColor="#5b6268" />
    </linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#a8643a" />
      <stop offset="0.08" stopColor="#c57f4e" />
      <stop offset="0.1" stopColor="#7e4424" />
      <stop offset="1" stopColor="#5a2d16" />
    </linearGradient>
    <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#fff3d6" stopOpacity="0.55" />
      <stop offset="1" stopColor="#fff3d6" stopOpacity="0" />
    </linearGradient>
    <radialGradient id="glow">
      <stop offset="0" stopColor="#fff6dc" stopOpacity="0.9" />
      <stop offset="1" stopColor="#fff6dc" stopOpacity="0" />
    </radialGradient>
    <linearGradient id="kraft" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#a7773f" />
      <stop offset="0.3" stopColor="#d6a565" />
      <stop offset="1" stopColor="#9a6a36" />
    </linearGradient>
  </defs>
);

/** god rays from a window */
export const Rays: React.FC<{x: number; y: number; angle: number; n?: number; len?: number; op?: number; t: number}> = ({x, y, angle, n = 5, len = 1500, op = 1, t}) => (
  <g transform={`translate(${x} ${y}) rotate(${angle})`} style={{mixBlendMode: 'screen'}} opacity={op} filter="url(#blur8)">
    {Array.from({length: n}, (_, i) => {
      const w = 60 + random(`rw${i}`) * 90;
      const off = i * 95 - n * 40;
      const a = 0.5 + 0.5 * Math.sin(t * 0.7 + i * 1.9);
      return <path key={i} d={`M ${off} 0 L ${off + w} 0 L ${off + w * 2.2} ${len} L ${off - w * 0.6} ${len} Z`} fill="url(#ray)" opacity={0.35 + 0.4 * a} />;
    })}
  </g>
);

/** floating dust motes in a light beam */
export const Dust: React.FC<{t: number; x: number; y: number; w: number; h: number; n?: number}> = ({t, x, y, w, h, n = 26}) => (
  <g style={{mixBlendMode: 'screen'}}>
    {Array.from({length: n}, (_, i) => {
      const px = x + ((random(`dx${i}`) * w + t * (8 + random(`dv${i}`) * 14)) % w);
      const py = y + ((random(`dy${i}`) * h - t * (6 + random(`dw${i}`) * 10) + h * 10) % h);
      const r = 1.5 + random(`dr${i}`) * 2.5;
      return <circle key={i} cx={px} cy={py} r={r} fill="#fff6dc" opacity={0.25 + 0.5 * Math.abs(Math.sin(t + i))} />;
    })}
  </g>
);

// ---------------------------------------------------------------- city
export const Tower: React.FC<{x: number; w: number; h: number; base: number; c: string; lit?: number; seed: number; top?: 'flat' | 'spire' | 'slant' | 'round'}> = ({x, w, h, base, c, lit = 0, seed, top = 'flat'}) => {
  const y = base - h;
  const cols = Math.max(2, Math.floor(w / 22));
  const rows = Math.floor(h / 30);
  const wins: React.ReactNode[] = [];
  if (lit > 0)
    for (let r = 1; r < rows; r++)
      for (let q = 0; q < cols; q++) {
        if (random(`w${seed}-${r}-${q}`) > lit) continue;
        wins.push(<rect key={`${r}-${q}`} x={x + 6 + (q * (w - 12)) / cols} y={y + r * 30} width={(w - 12) / cols - 5} height={14} fill="#ffd27a" opacity={0.75} />);
      }
  return (
    <g>
      {top === 'spire' ? <path d={`M ${x + w / 2 - 3} ${y} L ${x + w / 2} ${y - h * 0.18} L ${x + w / 2 + 3} ${y} Z`} fill={c} /> : null}
      {top === 'slant' ? (
        <path d={`M ${x} ${y + 30} L ${x + w} ${y - 40} L ${x + w} ${base} L ${x} ${base} Z`} fill={c} />
      ) : top === 'round' ? (
        <path d={`M ${x} ${y + w / 2} A ${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} L ${x + w} ${base} L ${x} ${base} Z`} fill={c} />
      ) : (
        <rect x={x} y={y} width={w} height={h} fill={c} />
      )}
      <rect x={x + w * 0.62} y={y + (top === 'slant' ? 0 : 0)} width={w * 0.38} height={h} fill="#000" opacity={0.18} />
      {wins}
    </g>
  );
};

export const Skyline: React.FC<{base: number; c: string; lit: number; seed: number; scale?: number; count?: number}> = ({base, c, lit, seed, scale = 1, count = 14}) => {
  const tops = ['flat', 'spire', 'slant', 'round', 'flat'] as const;
  let x = -200;
  const out: React.ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const w = (60 + random(`tw${seed}${i}`) * 90) * scale;
    const h = (220 + random(`th${seed}${i}`) * 520) * scale;
    out.push(<Tower key={i} x={x} w={w} h={h} base={base} c={c} lit={lit} seed={seed * 100 + i} top={tops[Math.floor(random(`tt${seed}${i}`) * tops.length)]} />);
    x += w + (8 + random(`tg${seed}${i}`) * 40) * scale;
  }
  return <g>{out}</g>;
};

export const Palm: React.FC<{x: number; y: number; h: number; c: string; sway: number}> = ({x, y, h, c, sway}) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M -7 0 C -4 ${-h * 0.4} ${sway * 0.4 - 6} ${-h * 0.8} ${sway} ${-h} L ${sway + 8} ${-h} C ${sway * 0.4 + 4} ${-h * 0.8} 6 ${-h * 0.4} 9 0 Z`} fill={c} />
    {Array.from({length: 9}, (_, i) => {
      const a = -160 + i * 40 + Math.sin(sway * 0.05 + i) * 5;
      return (
        <path
          key={i}
          transform={`translate(${sway + 2} ${-h}) rotate(${a})`}
          d={`M 0 0 C ${h * 0.12} -16 ${h * 0.28} -12 ${h * 0.38} 18 C ${h * 0.26} 0 ${h * 0.12} 0 0 6 Z`}
          fill={c}
        />
      );
    })}
  </g>
);

// ---------------------------------------------------------------- props
export const Paneer: React.FC<{x: number; y: number; w: number; tilt?: number}> = ({x, y, w, tilt = 0}) => (
  <image href={staticFile('pjp/cut/paneer.png')} x={x - w / 2} y={y - w * 0.494} width={w} height={w * 0.494} transform={`rotate(${tilt} ${x} ${y})`} />
);

/** steel milk pot (patila) on a burner */
export const Patila: React.FC<{x: number; y: number; w: number; t: number}> = ({x, y, w, t}) => {
  const h = w * 0.62;
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={6} rx={w * 0.62} ry={w * 0.1} fill="rgba(0,0,0,0.35)" filter="url(#blur4)" />
      <path d={`M ${-w / 2} ${-h} L ${-w * 0.47} 0 Q 0 ${w * 0.12} ${w * 0.47} 0 L ${w / 2} ${-h} Z`} fill="url(#steel)" />
      <ellipse cx={0} cy={-h} rx={w / 2} ry={w * 0.11} fill="#e9edf0" />
      <ellipse cx={0} cy={-h + 4} rx={w * 0.46} ry={w * 0.09} fill="#fbf7ec" />
      {/* milk surface shimmer */}
      <ellipse cx={-w * 0.12 + Math.sin(t * 2) * 6} cy={-h + 2} rx={w * 0.12} ry={w * 0.025} fill="#fff" opacity={0.8} />
      <path d={`M ${-w / 2} ${-h} Q 0 ${-h + w * 0.13} ${w / 2} ${-h}`} stroke="#8c949a" strokeWidth={3} fill="none" />
    </g>
  );
};

/** kraft carry bag with the PJ mark */
export const Bag: React.FC<{w: number; fill?: number}> = ({w, fill = 1}) => {
  const h = w * 1.15;
  return (
    <g>
      <path d={`M ${-w * 0.28} ${-h} C ${-w * 0.28} ${-h - w * 0.35} ${w * 0.28} ${-h - w * 0.35} ${w * 0.28} ${-h}`} stroke="#6b4a26" strokeWidth={6} fill="none" />
      <path d={`M ${-w / 2} ${-h} L ${w / 2} ${-h} L ${w * 0.54} 0 L ${-w * 0.54} 0 Z`} fill="url(#kraft)" />
      <path d={`M ${-w / 2} ${-h} L ${-w * 0.4} ${-h + w * 0.12} L ${w * 0.4} ${-h + w * 0.12} L ${w / 2} ${-h}`} fill="#8d602f" opacity={0.6} />
      <circle cx={0} cy={-h * 0.45} r={w * 0.2} fill="#fff4e0" opacity={fill} />
      <text x={0} y={-h * 0.45 + w * 0.07} fontSize={w * 0.2} fontFamily="PlayfairAd" fontWeight={700} fill="#a8360a" textAnchor="middle">PJ</text>
    </g>
  );
};

/** skewer of paneer tikka */
export const Tikka: React.FC<{x: number; y: number; s: number; rot?: number}> = ({x, y, s, rot = 0}) => {
  const items = ['p', 'o', 'p', 'c', 'p', 'o', 'p'];
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <rect x={-200} y={-3} width={400} height={6} rx={3} fill="#c9a26a" />
      {items.map((k, i) => {
        const cx = -150 + i * 50;
        if (k === 'p')
          return (
            <g key={i}>
              <rect x={cx - 22} y={-24} width={44} height={46} rx={7} fill="#f0c98a" />
              <rect x={cx - 22} y={-24} width={44} height={20} rx={7} fill="#f7dcaa" />
              <path d={`M ${cx - 18} ${-4} L ${cx - 6} ${-14} M ${cx + 2} ${10} L ${cx + 16} ${-2}`} stroke="#6b3412" strokeWidth={5} strokeLinecap="round" opacity={0.8} />
              <rect x={cx - 22} y={6} width={44} height={16} rx={7} fill="#d9842f" opacity={0.6} />
            </g>
          );
        if (k === 'o') return <path key={i} d={`M ${cx - 14} -22 Q ${cx + 10} 0 ${cx - 14} 22 L ${cx - 4} 22 Q ${cx + 20} 0 ${cx - 4} -22 Z`} fill="#e9d6e6" stroke="#b07aa6" strokeWidth={2} />;
        return <path key={i} d={`M ${cx - 16} -20 Q ${cx + 18} -26 ${cx + 14} 0 Q ${cx + 18} 24 ${cx - 16} 20 Z`} fill="#3f9a3a" stroke="#2a6e27" strokeWidth={2} />;
      })}
    </g>
  );
};

export const Plate: React.FC<{x: number; y: number; w: number}> = ({x, y, w}) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cx={0} cy={10} rx={w * 0.55} ry={w * 0.16} fill="rgba(0,0,0,0.3)" filter="url(#blur8)" />
    <ellipse cx={0} cy={0} rx={w / 2} ry={w * 0.15} fill="#f4f1ec" />
    <ellipse cx={0} cy={-2} rx={w * 0.38} ry={w * 0.11} fill="#e6e1d8" />
    <ellipse cx={-w * 0.18} cy={-w * 0.06} rx={w * 0.1} ry={w * 0.02} fill="#fff" opacity={0.8} />
  </g>
);

/** smartphone with a generic chat app (no third-party branding) */
export const Phone: React.FC<{w: number; msgs: {me: boolean; text: string; show: number}[]; typing?: number; title: string}> = ({w, msgs, typing = 0, title}) => {
  const h = w * 2.05;
  let y = h * 0.2;
  return (
    <g>
      <rect x={-w / 2 - 10} y={-10} width={w + 20} height={h + 20} rx={w * 0.14} fill="#141418" />
      <rect x={-w / 2} y={0} width={w} height={h} rx={w * 0.11} fill="#efe7dc" />
      <path d={`M ${-w / 2} ${w * 0.11} Q ${-w / 2} 0 ${-w / 2 + w * 0.11} 0 L ${w / 2 - w * 0.11} 0 Q ${w / 2} 0 ${w / 2} ${w * 0.11} L ${w / 2} ${h * 0.13} L ${-w / 2} ${h * 0.13} Z`} fill="#1f6f5c" />
      <circle cx={-w / 2 + w * 0.15} cy={h * 0.075} r={w * 0.07} fill="#f2b84b" />
      <text x={-w / 2 + w * 0.15} y={h * 0.075 + w * 0.028} fontSize={w * 0.07} fontFamily="PlayfairAd" fontWeight={700} fill="#7a1a10" textAnchor="middle">PJ</text>
      <text x={-w / 2 + w * 0.27} y={h * 0.083} fontSize={w * 0.06} fontFamily="PoppinsXB" fill="#fff">{title}</text>
      {msgs.map((m, i) => {
        const a = Math.max(0, Math.min(1, m.show));
        if (a <= 0) return null;
        const lines = wrap(m.text, 20);
        const bh = lines.length * w * 0.075 + w * 0.06;
        const bw = w * 0.74;
        const bx = m.me ? w / 2 - bw - w * 0.05 : -w / 2 + w * 0.05;
        const by = y;
        y += bh + w * 0.05;
        const sc = 0.6 + 0.4 * a;
        return (
          <g key={i} transform={`translate(${bx + (m.me ? bw : 0)} ${by}) scale(${sc}) translate(${m.me ? -bw : 0} 0)`} opacity={a}>
            <rect width={bw} height={bh} rx={w * 0.04} fill={m.me ? '#d3f5c4' : '#ffffff'} />
            {lines.map((l, j) => (
              <text key={j} x={w * 0.04} y={w * 0.085 + j * w * 0.075} fontSize={w * 0.058} fontFamily="PoppinsXB" fill="#24302b">
                {l}
              </text>
            ))}
          </g>
        );
      })}
      {typing > 0 ? (
        <g transform={`translate(${-w / 2 + w * 0.05} ${y})`} opacity={typing}>
          <rect width={w * 0.24} height={w * 0.12} rx={w * 0.05} fill="#fff" />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={w * (0.06 + i * 0.06)} cy={w * 0.06} r={w * 0.016} fill="#8a958f" />
          ))}
        </g>
      ) : null}
      <rect x={-w / 2} y={h - h * 0.08} width={w} height={h * 0.08} fill="#f7f2ea" />
      <rect x={-w / 2 + w * 0.05} y={h - h * 0.065} width={w * 0.7} height={h * 0.05} rx={h * 0.025} fill="#fff" />
      <circle cx={w / 2 - w * 0.12} cy={h - h * 0.04} r={h * 0.025} fill="#1f6f5c" />
    </g>
  );
};

function wrap(s: string, n: number) {
  const out: string[] = [];
  let cur = '';
  for (const w of s.split(' ')) {
    if ((cur + ' ' + w).trim().length > n && cur) {
      out.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) out.push(cur);
  return out;
}

export {tone};
