// "You see," diagrams: flat top-down boards (globe, route, split, grid, bars, title) drawn in SVG.
import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {cueFrame} from '../engine/cues.js';
import type {Shot, Word} from '../types';
import {fontFamily} from '../overlay/font';

const FPS = 30;
const INK = '#141414';

const prog = (frame: number, start: number | null, len = 18) =>
  start === null ? 1 : interpolate(frame, [start, start + len], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});

export const Board: React.FC<{shot: Shot; words: Word[]}> = ({shot, words}) => {
  const local = useCurrentFrame();
  const frame = shot.startFrame + local;
  const dur = shot.endFrame - shot.startFrame;
  const b = shot.board!;
  const cf = (key: string) => (b.cues?.[key] ? cueFrame(words, b.cues[key], shot.startWord, FPS) : null);
  const [z0, z1] = b.zoom ?? [1, 1.06];
  const zoom = interpolate(local, [0, dur], [z0, z1], {easing: Easing.inOut(Easing.sin)});
  const [fx, fy] = b.focus ?? [540, 960];
  const labelStyle: React.CSSProperties = {fontFamily, fontWeight: 800};

  let content: React.ReactNode = null;
  if (b.kind === 'globe') {
    const eq = prog(frame, cf('equator'), 22);
    const pin = cf('pin');
    const pinP = pin === null ? 0 : interpolate(frame, [pin, pin + 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(2.2))});
    const fieldLines = [140, 230, 320, 410].map((r, i) => (
      <g key={i} opacity={0.7}>
        <path d={`M540,${960 - 380} C${540 + r * 1.6},${960 - 300} ${540 + r * 1.6},${960 + 300} 540,${960 + 380}`} fill="none" stroke="#7e57c2" strokeWidth={6} strokeDasharray="18 14" />
        <path d={`M540,${960 - 380} C${540 - r * 1.6},${960 - 300} ${540 - r * 1.6},${960 + 300} 540,${960 + 380}`} fill="none" stroke="#7e57c2" strokeWidth={6} strokeDasharray="18 14" />
      </g>
    ));
    content = (
      <>
        {fieldLines}
        <circle cx={540} cy={960} r={330} fill="#4fa3e3" stroke={INK} strokeWidth={10} />
        {[-220, -110, 110, 220].map((dy) => (
          <ellipse key={dy} cx={540} cy={960 + dy} rx={Math.sqrt(330 * 330 - dy * dy)} ry={22} fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={4} />
        ))}
        {[0.35, 0.7].map((k) => <ellipse key={k} cx={540} cy={960} rx={330 * k} ry={330} fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={4} />)}
        <text x={540} y={560} textAnchor="middle" fontSize={64} style={labelStyle} fill={INK}>N</text>
        <text x={540} y={1400} textAnchor="middle" fontSize={64} style={labelStyle} fill={INK}>S</text>
        <path d="M150,975 C300,940 420,1000 540,965 C660,930 780,990 930,955" fill="none" stroke="#e53935" strokeWidth={14} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - eq} />
        <text x={540} y={1060} textAnchor="middle" fontSize={50} style={labelStyle} fill="#ffffff" stroke={INK} strokeWidth={8} paintOrder="stroke" opacity={eq}>{b.labels?.[0] ?? 'magnetic equator'}</text>
        {pin !== null && (
          <g transform={`translate(640, ${958 - (1 - pinP) * 300}) scale(${pinP})`}>
            <path d="M0,0 C-40,-60 -48,-90 -48,-110 A48,48 0 1 1 48,-110 C48,-90 40,-60 0,0 Z" fill="#e53935" stroke={INK} strokeWidth={8} />
            <circle cx={0} cy={-110} r={18} fill="#ffffff" />
            <text x={0} y={-180} textAnchor="middle" fontSize={58} style={labelStyle} fill="#ffffff" stroke={INK} strokeWidth={10} paintOrder="stroke">{b.labels?.[1] ?? 'Thumba'}</text>
          </g>
        )}
      </>
    );
  } else if (b.kind === 'route') {
    const pts = b.points ?? [[200, 1400], [540, 900], [880, 500]];
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');
    const r = prog(frame, cf('draw'), 40);
    const color = b.colors?.[0] ?? '#e53935';
    content = (
      <>
        <path d={d} fill="none" stroke={color} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - r} />
        <path d={d} fill="none" stroke="#fffaf0" strokeWidth={5} strokeDasharray="4 26" strokeLinecap="round" opacity={r > 0 ? 1 : 0} />
        {pts.map((p, i) => {
          const show = prog(frame, cf('p' + i) ?? cf('draw'), 8);
          return (
            <g key={i} transform={`translate(${p[0]},${p[1]}) scale(${show})`}>
              <circle r={34} fill={b.colors?.[i + 1] ?? '#ffffff'} stroke={INK} strokeWidth={9} />
              {b.labels?.[i] && <text y={-60} textAnchor="middle" fontSize={56} style={labelStyle} fill="#ffffff" stroke={INK} strokeWidth={10} paintOrder="stroke">{b.labels[i]}</text>}
            </g>
          );
        })}
      </>
    );
  } else if (b.kind === 'split') {
    const right = prog(frame, cf('right'), 14);
    content = (
      <>
        <rect x={70} y={210} width={940} height={480} rx={30} fill="#fff8e7" stroke={INK} strokeWidth={10} />
        <rect x={70} y={730} width={940} height={480} rx={30} fill="#fff8e7" stroke={INK} strokeWidth={10} opacity={right} />
        <text x={540} y={445} textAnchor="middle" fontSize={84} style={labelStyle} fill={b.colors?.[0] ?? '#e53935'}>{b.labels?.[0]}</text>
        <text x={540} y={555} textAnchor="middle" fontSize={56} style={labelStyle} fill={INK}>{b.labels?.[1]}</text>
        <text x={540} y={965} textAnchor="middle" fontSize={84} style={labelStyle} fill={b.colors?.[1] ?? '#43a047'} opacity={right}>{b.labels?.[2]}</text>
        <text x={540} y={1075} textAnchor="middle" fontSize={56} style={labelStyle} fill={INK} opacity={right}>{b.labels?.[3]}</text>
      </>
    );
  } else if (b.kind === 'grid') {
    // N little tokens popping in row by row (e.g. tiffins, people, papads)
    const n = b.values?.[0] ?? 48;
    const cols = b.values?.[1] ?? 6;
    const start = cf('fill') ?? shot.startFrame;
    const items = [];
    const cell = 900 / cols;
    // keep the last row above the caption band (~y 1240)
    const rows = Math.ceil(n / cols);
    const step = rows > 1 ? Math.min(cell * 0.9, 660 / (rows - 1)) : cell * 0.9;
    const k = step / (cell * 0.9);
    for (let i = 0; i < n; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const appear = interpolate(frame, [start + i * 0.8, start + i * 0.8 + 6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(2))});
      const col = (b.colors ?? ['#e53935', '#1e88e5', '#43a047', '#fdd835'])[i % (b.colors?.length ?? 4)];
      items.push(
        <g key={i} transform={`translate(${540 + (c - (cols - 1) / 2) * cell * k}, ${520 + r * step}) scale(${appear * k})`}>
          <rect x={-cell * 0.32} y={-cell * 0.3} width={cell * 0.64} height={cell * 0.6} rx={14} fill="#cfd8dc" stroke={INK} strokeWidth={6} />
          <circle r={cell * 0.12} fill={col} stroke={INK} strokeWidth={4} />
        </g>,
      );
    }
    content = (
      <>
        {items}
        {b.title && <text x={540} y={400} textAnchor="middle" fontSize={70} style={labelStyle} fill="#ffffff" stroke={INK} strokeWidth={12} paintOrder="stroke">{b.title}</text>}
      </>
    );
  } else if (b.kind === 'bars') {
    const vals = b.values ?? [1, 3];
    const max = Math.max(...vals);
    const bw = 700 / vals.length;
    content = (
      <>
        {b.title && <text x={540} y={430} textAnchor="middle" fontSize={64} style={labelStyle} fill="#ffffff" stroke={INK} strokeWidth={12} paintOrder="stroke">{b.title}</text>}
        <line x1={150} y1={1500} x2={950} y2={1500} stroke={INK} strokeWidth={10} strokeLinecap="round" />
        {vals.map((v, i) => {
          const p = prog(frame, cf('b' + i) ?? shot.startFrame + i * 10, 22);
          const h = Math.max(14, (v / max) * 900) * p;
          return (
            <g key={i}>
              <rect x={190 + i * bw} y={1500 - h} width={bw * 0.7} height={h} rx={16} fill={b.colors?.[i] ?? '#43a047'} stroke={INK} strokeWidth={8} />
              {(() => {
                // "name: value" -> two lines; shrink to fit the bar's slot
                const lines = (b.labels?.[i] ?? '').split(/:\s*|\n/).filter(Boolean);
                const longest = Math.max(1, ...lines.map((l) => l.length));
                const fs = Math.min(50, (bw * 0.98) / (longest * 0.56));
                return lines.map((l, k) => (
                  <text key={k} x={190 + i * bw + bw * 0.35} y={1575 + k * fs * 1.2} textAnchor="middle" fontSize={fs} style={labelStyle} fill={INK}>{l}</text>
                ));
              })()}
            </g>
          );
        })}
      </>
    );
  } else if (b.kind === 'title') {
    const p = prog(frame, shot.startFrame, 10);
    const words = (b.title ?? '').split(' ');
    const lines: string[] = [];
    for (const w of words) {
      const last = lines[lines.length - 1];
      if (last && (last + ' ' + w).length <= 10) lines[lines.length - 1] = last + ' ' + w;
      else lines.push(w);
    }
    const fs = Math.min(150, 1700 / Math.max(...lines.map((l) => l.length)));
    content = (
      <g transform={`translate(540 960) scale(${0.7 + p * 0.3}) translate(-540 -960)`}>
        {lines.map((l, i) => (
          <text key={i} x={540} y={960 + (i - (lines.length - 1) / 2) * fs * 1.1 + fs * 0.35} textAnchor="middle" fontSize={fs} style={labelStyle} fill="#ffffff" stroke={INK} strokeWidth={16} paintOrder="stroke">{l}</text>
        ))}
      </g>
    );
  }

  return (
    <AbsoluteFill style={{background: b.bg ?? '#e9d3a6'}}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{transform: `scale(${zoom})`, transformOrigin: `${(fx / 1080) * 100}% ${(fy / 1920) * 100}%`}}>
        <defs>
          <pattern id="paper" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M0,60 L60,0" stroke="#000" strokeOpacity={0.04} strokeWidth={6} />
          </pattern>
        </defs>
        <rect width={1080} height={1920} fill="url(#paper)" />
        {content}
      </svg>
    </AbsoluteFill>
  );
};
