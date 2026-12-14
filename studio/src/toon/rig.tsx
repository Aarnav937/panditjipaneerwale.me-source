import React from 'react';
import {staticFile} from 'remotion';

// Semi-realistic 2.5D cut-out character rig, drawn in SVG.
// Forward kinematics through nested <g> transforms; every limb is a tapered
// capsule with a cylindrical gradient (light from the upper left) and a soft
// rim, so bodies read as round. Faces turn in 2.5D (features slide, far eye
// narrows, the near ear shows), blink, emote and lip-sync from the voice.

export interface Pose {
  x: number;
  y: number; // ground point
  s: number; // scale
  face: number; // 1 = facing right, -1 = left
  lean: number; // torso tilt (deg, + = forward)
  head: number; // head tilt (deg, + = forward/down)
  turn: number; // 0 = front, 1 = full profile toward facing
  shF: number; elF: number; shB: number; elB: number; // arms (deg, + = forward / bend)
  hipF: number; knF: number; hipB: number; knB: number; // legs (deg, + = forward / knee bend)
  bob: number; // vertical body offset (px)
  mouth: number; // 0..1 open
  smile: number; // -1 sad .. 1 big smile
  blink: number; // 0 open .. 1 closed
  brow: number; // -1 frown .. 1 raised
  look: number; // eye direction -1..1 (in facing space)
  sit: number; // 0 standing .. 1 seated (pelvis drops, thighs forward)
}

export interface Hold {src?: string; node?: React.ReactNode; w: number; h: number; dx?: number; dy?: number; rot?: number}

export const REST: Pose = {
  x: 540, y: 1500, s: 1, face: 1, lean: 0, head: 0, turn: 0.35,
  shF: 6, elF: 10, shB: -6, elB: 10, hipF: 2, knF: 2, hipB: -2, knB: 2, bob: 0,
  mouth: 0, smile: 0.35, blink: 0, brow: 0, look: 0.3, sit: 0,
};

export interface Look {
  id: string;
  skin: string;
  hair: string;
  hairStyle: 'short' | 'bun' | 'curly' | 'helmet';
  top: string; // shirt / kurta colour
  topStyle: 'kurta' | 'kurti' | 'tee' | 'jacket';
  bottom: string;
  shoe: string;
  sleeves: 'full' | 'short';
  apron?: string; // Pandit Ji's saffron apron
  dupatta?: string;
  moustache?: string;
  glasses?: boolean;
  child?: boolean;
  lips?: string;
}

// ------------------------------------------------------------ colour helpers
function hex(c: string) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function tone(c: string, k: number) {
  // k > 1 lightens toward white, k < 1 darkens
  const [r, g, b] = hex(c);
  const f = (v: number) => Math.round(k >= 1 ? v + (255 - v) * (k - 1) : v * k);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

// cylindrical shading gradient in the limb's own space (objectBoundingBox)
const Cyl: React.FC<{id: string; c: string}> = ({id, c}) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stopColor={tone(c, 0.78)} />
    <stop offset="0.22" stopColor={tone(c, 1.12)} />
    <stop offset="0.5" stopColor={c} />
    <stop offset="0.85" stopColor={tone(c, 0.72)} />
    <stop offset="1" stopColor={tone(c, 0.6)} />
  </linearGradient>
);

function capsule(L: number, w0: number, w1: number) {
  const a = w0 / 2;
  const b = w1 / 2;
  return `M ${-a} 0 C ${-a} ${-a * 1.1} ${a} ${-a * 1.1} ${a} 0 L ${b} ${L} C ${b} ${L + b * 1.1} ${-b} ${L + b * 1.1} ${-b} ${L} Z`;
}

const R = (a: number) => `rotate(${-a})`; // + = forward (toward facing)
const RK = (a: number) => `rotate(${a})`; // knees bend backward

// ------------------------------------------------------------ the character
export const Character: React.FC<{look: Look; pose: Pose; hold?: Hold | null; phone?: boolean; ladle?: boolean; children?: React.ReactNode}> = ({look, pose, hold, phone, ladle}) => {
  const p = pose;
  const k = look.child ? 0.68 : 1; // child proportions: shorter limbs, bigger head ratio
  const H = look.child ? 1.12 : 1;
  const T = 178 * k; // torso
  const UA = 108 * k, FA = 100 * k; // arms
  const TH = 158 * k, SH = 150 * k; // legs
  const id = look.id;
  const g = (n: string) => `url(#${id}-${n})`;
  const sitDrop = p.sit * (TH * 0.95);
  const hipY = -(TH + SH + 14 * k) + sitDrop + p.bob;
  const legCol = look.bottom;
  const shinCol = look.child ? look.skin : look.bottom;
  const armCol = look.top;
  const foreCol = look.sleeves === 'full' ? armCol : look.skin;

  const leg = (hip: number, knee: number, front: boolean) => {
    const sitHip = hip + p.sit * 88;
    const sitKnee = knee + p.sit * 88;
    return (
      <g transform={R(sitHip)}>
        <path d={capsule(TH, 44 * k, 36 * k)} fill={g('legs')} stroke={tone(legCol, 0.5)} strokeOpacity={0.35} strokeWidth={1.5} />
        <g transform={`translate(0 ${TH}) ${RK(sitKnee)}`}>
          <path d={capsule(SH, 35 * k, 27 * k)} fill={g(look.child ? 'skinlimb' : 'legs')} stroke={tone(shinCol, 0.5)} strokeOpacity={0.35} strokeWidth={1.5} />
          {look.child ? <path d={`M ${-19 * k} 0 L ${19 * k} 0 L ${18 * k} ${-28 * k} L ${-18 * k} ${-28 * k} Z`} fill="none" /> : null}
          {/* shoe */}
          <g transform={`translate(0 ${SH + 4 * k}) ${R(-(sitKnee - sitHip) * 0.0)}`}>
            <path d={`M ${-14 * k} ${-10 * k} C ${-16 * k} ${6 * k} ${-12 * k} ${12 * k} 0 ${12 * k} L ${44 * k} ${12 * k} C ${52 * k} ${12 * k} ${52 * k} ${-2 * k} ${40 * k} ${-4 * k} L ${14 * k} ${-12 * k} Z`} fill={front ? tone(look.shoe, 1.05) : tone(look.shoe, 0.8)} />
            <path d={`M ${-14 * k} ${8 * k} L ${48 * k} ${8 * k}`} stroke={tone(look.shoe, 0.5)} strokeWidth={3 * k} />
          </g>
        </g>
      </g>
    );
  };

  const hand = (open = 1) => (
    <g>
      <path d={`M ${-12 * k} 0 C ${-15 * k} ${14 * k} ${-11 * k} ${30 * k} 0 ${31 * k} C ${11 * k} ${30 * k} ${14 * k} ${14 * k} ${12 * k} 0 Z`} fill={g('skinlimb')} />
      <path d={`M ${9 * k} ${6 * k} C ${18 * k} ${10 * k} ${18 * k} ${18 * k} ${12 * k} ${22 * k}`} stroke={tone(look.skin, 0.75)} strokeWidth={6 * k * open} strokeLinecap="round" fill="none" />
    </g>
  );

  const arm = (sh: number, el: number, front: boolean) => (
    <g transform={R(sh)}>
      <path d={capsule(UA, 36 * k, 30 * k)} fill={g('arm')} stroke={tone(armCol, 0.5)} strokeOpacity={0.3} strokeWidth={1.5} />
      <g transform={`translate(0 ${UA}) ${R(el)}`}>
        <path d={capsule(FA, 29 * k, 24 * k)} fill={g(look.sleeves === 'full' ? 'arm' : 'skinlimb')} stroke={tone(foreCol, 0.5)} strokeOpacity={0.3} strokeWidth={1.5} />
        <g transform={`translate(0 ${FA - 2 * k})`}>
          {front && hold ? (
            <g transform={`translate(${(hold.dx ?? 0) * k} ${(hold.dy ?? 18) * k}) rotate(${sh + el + p.lean + (hold.rot ?? 0)})`}>
              {hold.node ?? <image href={staticFile(hold.src ?? '')} x={-hold.w / 2} y={-hold.h} width={hold.w} height={hold.h} style={{filter: 'drop-shadow(0 6px 6px rgba(0,0,0,0.35))'}} />}
            </g>
          ) : null}
          {front && ladle ? (
            <g transform={`rotate(${sh + el + p.lean + 12})`}>
              <path d="M -4 -20 L 4 -20 L 5 190 L -5 190 Z" fill="url(#steel-v)" />
              <path d="M -30 186 Q 0 236 30 186 Z" fill="url(#steel-v)" stroke="#6d7378" strokeWidth={1.5} />
            </g>
          ) : null}
          {front && phone ? (
            <g transform={`rotate(${sh + el + p.lean - 8}) translate(${6 * k} ${-26 * k})`}>
              <rect x={-16} y={-30} width={32} height={60} rx={6} fill="#1b1b1f" />
              <rect x={-13} y={-26} width={26} height={50} rx={3} fill="#9fe3c9" />
            </g>
          ) : null}
          {hand()}
        </g>
      </g>
    </g>
  );

  // ---------------- torso / clothes (origin at hips, y up negative)
  const sw = 116 * k; // shoulder width
  const ww = 96 * k; // waist
  const hem = look.topStyle === 'kurta' || look.topStyle === 'kurti' ? 150 * k : look.topStyle === 'jacket' ? 30 * k : 18 * k;
  const hw = look.topStyle === 'kurta' || look.topStyle === 'kurti' ? 128 * k : 100 * k;
  const torsoPath = `M ${-sw / 2} ${-T + 10 * k} C ${-sw / 2} ${-T - 6 * k} ${sw / 2} ${-T - 6 * k} ${sw / 2} ${-T + 10 * k} C ${sw / 2 + 4 * k} ${-T * 0.5} ${ww / 2 + 2 * k} ${-T * 0.2} ${ww / 2} 0 L ${hw / 2} ${hem} C ${hw / 4} ${hem + 8 * k} ${-hw / 4} ${hem + 8 * k} ${-hw / 2} ${hem} L ${-ww / 2} 0 C ${-ww / 2 - 2 * k} ${-T * 0.2} ${-sw / 2 - 4 * k} ${-T * 0.5} ${-sw / 2} ${-T + 10 * k} Z`;

  // ---------------- head
  const hh = 106 * k * H; // head height
  const hwid = 84 * k * H;
  const turn = Math.max(-1, Math.min(1, p.turn));
  const fx = turn * 15 * k * H;
  const eyeY = -hh * 0.5;
  const eyeGap = 14 * k * H * (1 - 0.3 * Math.abs(turn));
  const eye = (side: number) => {
    const far = side === 1 ? 1 - 0.35 * Math.max(0, turn) : 1 - 0.35 * Math.max(0, -turn);
    const ex = fx + side * eyeGap;
    const ry = 5.6 * k * H * (1 - p.blink);
    return (
      <g transform={`translate(${ex} ${eyeY}) scale(${far} 1)`}>
        <ellipse rx={8.5 * k * H} ry={Math.max(0.6, ry)} fill="#fbf7f2" />
        {p.blink < 0.6 ? (
          <>
            <circle cx={p.look * 3 * k} cy={0.5} r={4.4 * k * H} fill="#3a2316" />
            <circle cx={p.look * 3 * k} cy={0.5} r={2.2 * k * H} fill="#120a06" />
            <circle cx={p.look * 3 * k - 1.6} cy={-1.4} r={1.3 * k * H} fill="#ffffff" />
          </>
        ) : null}
        <path d={`M ${-9 * k * H} ${-ry * 0.2} Q 0 ${-ry - 4 * k} ${9 * k * H} ${-ry * 0.2}`} stroke="#2a1a12" strokeWidth={2.2 * k} fill="none" strokeLinecap="round" />
      </g>
    );
  };
  const brow = (side: number) => {
    const ex = fx + side * eyeGap;
    const a = p.brow * 10 * side * -1 + side * 4;
    return <path transform={`translate(${ex} ${eyeY - 12 * k * H - p.brow * 3}) rotate(${a})`} d={`M ${-9 * k} 1 Q 0 ${-3 * k} ${9 * k} 0`} stroke={look.hairStyle === 'helmet' ? '#2a1a12' : tone(look.hair, 0.9)} strokeWidth={4 * k} strokeLinecap="round" fill="none" />;
  };
  const mouthY = -hh * 0.2;
  const mouth = () => {
    const mw = 11 * k * H * (1 - 0.25 * Math.abs(turn));
    if (p.mouth > 0.08) {
      const oh = (2.5 + 11 * p.mouth) * k * H;
      return (
        <g transform={`translate(${fx + turn * 3} ${mouthY})`}>
          <ellipse rx={mw * (0.85 + 0.15 * p.smile)} ry={oh / 2} fill="#5b1a1c" />
          <path d={`M ${-mw * 0.7} ${-oh / 2 + 1} Q 0 ${-oh / 2 + 3.5} ${mw * 0.7} ${-oh / 2 + 1}`} stroke="#fff" strokeWidth={2.4} fill="none" />
          <ellipse cy={oh * 0.25} rx={mw * 0.5} ry={oh * 0.18} fill="#c2555a" />
        </g>
      );
    }
    const c = p.smile * 6 * k;
    return <path transform={`translate(${fx + turn * 3} ${mouthY})`} d={`M ${-mw} ${-c * 0.3} Q 0 ${c} ${mw} ${-c * 0.3}`} stroke={look.lips ?? tone(look.skin, 0.55)} strokeWidth={3 * k} strokeLinecap="round" fill="none" />;
  };

  const hairBack =
    look.hairStyle === 'bun' ? (
      <g>
        <circle cx={-turn * 26 * k} cy={-hh * 0.95} r={22 * k} fill={look.hair} />
        <path d={`M ${-hwid / 2 - 2} ${-hh * 0.55} C ${-hwid / 2 - 6} ${-hh * 0.1} ${-hwid / 2 + 4} ${hh * 0.15} ${-hwid / 2 + 14} ${hh * 0.1} L ${-hwid / 2 + 10} ${-hh * 0.5} Z`} fill={look.hair} />
      </g>
    ) : null;
  const hairFront = () => {
    switch (look.hairStyle) {
      case 'short':
        return <path d={`M ${-hwid / 2 - 3} ${-hh * 0.48} C ${-hwid / 2 - 8} ${-hh * 1.2} ${hwid / 2 + 8} ${-hh * 1.22} ${hwid / 2 + 1} ${-hh * 0.6} C ${hwid * 0.28} ${-hh * 0.86} ${-hwid * 0.1 + fx} ${-hh * 0.9} ${-hwid / 2 + 8} ${-hh * 0.62} Z`} fill={look.hair} />;
      case 'bun':
        return <path d={`M ${-hwid / 2 - 2} ${-hh * 0.45} C ${-hwid / 2 - 4} ${-hh * 1.1} ${hwid / 2 + 4} ${-hh * 1.12} ${hwid / 2 + 2} ${-hh * 0.5} C ${hwid * 0.3} ${-hh * 0.8} ${fx} ${-hh * 0.86} ${fx - 2} ${-hh * 0.84} C ${-hwid * 0.2} ${-hh * 0.86} ${-hwid * 0.4} ${-hh * 0.7} ${-hwid / 2 + 6} ${-hh * 0.4} Z`} fill={look.hair} />;
      case 'curly':
        return (
          <g fill={look.hair}>
            {Array.from({length: 13}, (_, i) => {
              const a = Math.PI * (0.95 + (i / 12) * 1.1);
              return <circle key={i} cx={Math.cos(a) * hwid * 0.52} cy={-hh * 0.55 + Math.sin(a) * hh * 0.5} r={12 * k * H} />;
            })}
            <ellipse cx={0} cy={-hh * 0.86} rx={hwid * 0.46} ry={hh * 0.2} />
          </g>
        );
      case 'helmet':
        return (
          <g>
            <path d={`M ${-hwid / 2 - 10} ${-hh * 0.5} C ${-hwid / 2 - 14} ${-hh * 1.32} ${hwid / 2 + 14} ${-hh * 1.32} ${hwid / 2 + 10} ${-hh * 0.5} L ${hwid / 2 + 4} ${-hh * 0.42} L ${-hwid / 2 - 4} ${-hh * 0.42} Z`} fill="url(#helmet-grad)" />
            <path d={`M ${-hwid / 2 - 6} ${-hh * 0.66} C ${-hwid * 0.2} ${-hh * 0.72} ${hwid * 0.3} ${-hh * 0.72} ${hwid / 2 + 22} ${-hh * 0.64} L ${hwid / 2 + 18} ${-hh * 0.58} C ${hwid * 0.3} ${-hh * 0.64} ${-hwid * 0.2} ${-hh * 0.64} ${-hwid / 2 - 6} ${-hh * 0.6} Z`} fill="#3a2a22" />
            <path d={`M ${-hwid * 0.3} ${-hh * 1.08} C ${-hwid * 0.1} ${-hh * 1.18} ${hwid * 0.15} ${-hh * 1.17} ${hwid * 0.3} ${-hh * 1.1}`} stroke="#ffd8a8" strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.7} />
            <g transform={`translate(${-turn * 10} ${-hh * 0.86}) scale(${p.face} 1)`}>
              <text y={6} fontSize={22} fontWeight={800} fill="#fff" textAnchor="middle" fontFamily="PoppinsXB">PJ</text>
            </g>
          </g>
        );
    }
  };

  const ear = (side: number) => <ellipse cx={side * (hwid / 2 - 2)} cy={-hh * 0.47} rx={6 * k * H} ry={10 * k * H} fill={tone(look.skin, 0.92)} />;

  const head = (
    <g transform={`translate(0 ${-T - 14 * k}) ${R(-p.head)}`}>
      {/* neck */}
      <path d={capsule(18 * k, 30 * k, 32 * k)} transform={`translate(0 ${-14 * k})`} fill={tone(look.skin, 0.82)} />
      <g transform={`translate(0 ${-6 * k})`}>
        {hairBack}
        {Math.abs(turn) < 0.25 ? (
          <>
            {ear(-1)}
            {ear(1)}
          </>
        ) : (
          ear(-Math.sign(turn))
        )}
        <path
          d={`M 0 ${-hh} C ${hwid * 0.62} ${-hh} ${hwid * 0.56} ${-hh * 0.28} ${hwid * 0.36} ${-hh * 0.08} C ${hwid * 0.2} ${hh * 0.02} ${-hwid * 0.2} ${hh * 0.02} ${-hwid * 0.36} ${-hh * 0.08} C ${-hwid * 0.56} ${-hh * 0.28} ${-hwid * 0.62} ${-hh} 0 ${-hh} Z`}
          transform={`translate(${turn * 4} 0)`}
          fill={g('skinhead')}
        />
        {/* cheek warmth */}
        <ellipse cx={fx + eyeGap * 1.3} cy={-hh * 0.32} rx={9 * k} ry={5 * k} fill="#e07a6a" opacity={0.18} />
        <ellipse cx={fx - eyeGap * 1.3} cy={-hh * 0.32} rx={9 * k} ry={5 * k} fill="#e07a6a" opacity={0.18 * (1 - Math.max(0, turn))} />
        {eye(-1)}
        {eye(1)}
        {brow(-1)}
        {brow(1)}
        {/* nose */}
        <path d={`M ${fx + turn * 7} ${-hh * 0.42} Q ${fx + turn * 12 + 5 * k} ${-hh * 0.3} ${fx + turn * 7 - 1} ${-hh * 0.29}`} stroke={tone(look.skin, 0.62)} strokeWidth={2.4 * k} fill="none" strokeLinecap="round" />
        {look.moustache ? (
          <path transform={`translate(${fx + turn * 4} ${-hh * 0.255})`} d={`M ${-15 * k} ${4 * k} C ${-10 * k} ${-5 * k} ${-3 * k} ${-4 * k} 0 ${-1 * k} C ${3 * k} ${-4 * k} ${10 * k} ${-5 * k} ${15 * k} ${4 * k} C ${8 * k} ${1 * k} ${3 * k} ${2 * k} 0 ${2 * k} C ${-3 * k} ${2 * k} ${-8 * k} ${1 * k} ${-15 * k} ${4 * k} Z`} fill={look.moustache} />
        ) : null}
        {mouth()}
        {hairFront()}
        {look.hairStyle !== 'helmet' ? (
          <path d={`M ${-hwid * 0.28 + fx * 0.3} ${-hh * 0.98} Q ${-hwid * 0.05 + fx * 0.3} ${-hh * 1.06} ${hwid * 0.22 + fx * 0.3} ${-hh * 0.98}`} stroke="#fff" strokeOpacity={0.22} strokeWidth={5 * k} strokeLinecap="round" fill="none" />
        ) : null}
        {look.glasses ? (
          <g stroke="#3b2a1e" strokeWidth={2.2} fill="rgba(255,255,255,0.08)">
            <circle cx={fx - eyeGap} cy={eyeY} r={11 * k} />
            <circle cx={fx + eyeGap} cy={eyeY} r={11 * k} />
            <path d={`M ${fx - eyeGap + 11 * k} ${eyeY} L ${fx + eyeGap - 11 * k} ${eyeY}`} />
          </g>
        ) : null}
      </g>
    </g>
  );

  return (
    <g transform={`translate(${p.x} ${p.y}) scale(${p.s * p.face} ${p.s})`}>
      <defs>
        <Cyl id={`${id}-legs`} c={legCol} />
        <Cyl id={`${id}-arm`} c={armCol} />
        <Cyl id={`${id}-skinlimb`} c={look.skin} />
        <Cyl id={`${id}-top`} c={look.top} />
        <radialGradient id={`${id}-skinhead`} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor={tone(look.skin, 1.12)} />
          <stop offset="0.55" stopColor={look.skin} />
          <stop offset="1" stopColor={tone(look.skin, 0.7)} />
        </radialGradient>
        {look.apron ? <Cyl id={`${id}-apron`} c={look.apron} /> : null}
        <linearGradient id="torso-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.10" />
          <stop offset="0.35" stopColor="#000" stopOpacity="0" />
          <stop offset="0.75" stopColor="#000" stopOpacity="0.06" />
          <stop offset="1" stopColor="#000" stopOpacity="0.18" />
        </linearGradient>
        <linearGradient id="steel-v" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7d858b" />
          <stop offset="0.35" stopColor="#f2f5f7" />
          <stop offset="0.7" stopColor="#a9b1b7" />
          <stop offset="1" stopColor="#5f666b" />
        </linearGradient>
        <linearGradient id="helmet-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffb25a" />
          <stop offset="0.6" stopColor="#ff6a00" />
          <stop offset="1" stopColor="#b84300" />
        </linearGradient>
      </defs>
      {/* contact shadow */}
      <ellipse cx={10} cy={2} rx={(look.child ? 62 : 86) * (1 - p.sit * 0.2)} ry={13} fill="rgba(0,0,0,0.28)" />
      <g transform={`translate(0 ${hipY})`}>
        <g transform={R(p.lean)}>
          <g transform={`translate(${-sw * 0.4} ${-T + 18 * k})`} opacity={0.92}>{arm(p.shB, p.elB, false)}</g>
        </g>
        <g>{leg(p.hipB, p.knB, false)}</g>
        <g>{leg(p.hipF, p.knF, true)}</g>
        <g transform={R(p.lean)}>
          <path d={torsoPath} fill={g('top')} stroke={tone(look.top, 0.5)} strokeOpacity={0.35} strokeWidth={1.5} />
          <path d={torsoPath} fill="url(#torso-shade)" />
          {look.topStyle === 'kurta' || look.topStyle === 'kurti' ? (
            <g stroke={tone(look.top, 0.72)} strokeWidth={2.2} fill="none" opacity={0.6} strokeLinecap="round">
              <path d={`M ${-ww * 0.3} ${10 * k} Q ${-ww * 0.34} ${hem * 0.5} ${-hw * 0.32} ${hem - 4 * k}`} />
              <path d={`M ${ww * 0.18} ${14 * k} Q ${ww * 0.24} ${hem * 0.55} ${hw * 0.24} ${hem - 2 * k}`} />
              <path d={`M ${-sw * 0.3} ${-T * 0.42} Q ${-sw * 0.18} ${-T * 0.3} ${-sw * 0.28} ${-T * 0.18}`} />
            </g>
          ) : (
            <path d={`M ${-ww * 0.25} ${-T * 0.2} Q ${-ww * 0.1} ${-T * 0.12} ${-ww * 0.2} ${-4 * k}`} stroke={tone(look.top, 0.75)} strokeWidth={2} fill="none" opacity={0.5} />
          )}
          {/* collar / placket */}
          {look.topStyle === 'kurta' || look.topStyle === 'kurti' ? (
            <path d={`M ${-12 * k} ${-T + 2 * k} L 0 ${-T + 30 * k} L ${12 * k} ${-T + 2 * k} M 0 ${-T + 30 * k} L 0 ${-T + 80 * k}`} stroke={tone(look.top, 0.6)} strokeWidth={2.5} fill="none" />
          ) : null}
          {look.topStyle === 'jacket' ? <path d={`M 0 ${-T + 4 * k} L 0 ${10 * k}`} stroke={tone(look.top, 0.5)} strokeWidth={3} /> : null}
          {look.apron ? (
            <g>
              <path d={`M ${-34 * k} ${-T + 44 * k} L ${34 * k} ${-T + 44 * k} L ${44 * k} ${hem - 30 * k} L ${-44 * k} ${hem - 30 * k} Z`} fill={g('apron')} />
              <path d={`M ${-34 * k} ${-T + 44 * k} L ${-26 * k} ${-T + 2 * k} M ${34 * k} ${-T + 44 * k} L ${26 * k} ${-T + 2 * k}`} stroke={tone(look.apron, 0.7)} strokeWidth={4} />
              <circle cx={0} cy={-T * 0.35} r={22 * k} fill="#fff4e0" />
              <text transform={`scale(${p.face} 1)`} x={0} y={-T * 0.35 + 7 * k} fontSize={20 * k} fontFamily="PlayfairAd" fontWeight={700} fill="#a8360a" textAnchor="middle">PJ</text>
            </g>
          ) : null}
          {look.dupatta ? (
            <path d={`M ${sw * 0.42} ${-T + 4 * k} C ${sw * 0.1} ${-T * 0.6} ${-sw * 0.2} ${-T * 0.3} ${-ww * 0.5} ${-T * 0.05} L ${-ww * 0.52} ${-T * 0.05 + 26 * k} C ${-sw * 0.1} ${-T * 0.25} ${sw * 0.2} ${-T * 0.5} ${sw * 0.5} ${-T + 26 * k} Z`} fill={look.dupatta} opacity={0.92} />
          ) : null}
          {head}
          <g transform={`translate(${sw * 0.4} ${-T + 18 * k})`}>{arm(p.shF, p.elF, true)}</g>
        </g>
      </g>
    </g>
  );
};

// ------------------------------------------------------------ 2-bone IK
/** shoulder + elbow angles that put a hand at world point (tx, ty) */
export function reach(look: Look, p: Pose, tx: number, ty: number, front = true): {sh: number; el: number} {
  const k = look.child ? 0.68 : 1;
  const T = 178 * k, UA = 108 * k, FA = 100 * k + 16 * k;
  const TH = 158 * k, SH = 150 * k;
  const sw = 116 * k;
  const hipY = -(TH + SH + 14 * k) + p.sit * (TH * 0.95) + p.bob;
  const sx = (front ? 1 : -1) * sw * 0.4;
  const sy = -T + 18 * k;
  const lr = (p.lean * Math.PI) / 180;
  // shoulder in body coords after the torso lean (rotate(-lean))
  const rx = sx * Math.cos(lr) + sy * Math.sin(lr);
  const ry = -sx * Math.sin(lr) + sy * Math.cos(lr);
  const wx = p.x + p.face * p.s * rx;
  const wy = p.y + p.s * (hipY + ry);
  const dx = ((tx - wx) * p.face) / p.s;
  const dy = (ty - wy) / p.s;
  const d = Math.max(Math.abs(UA - FA) + 1, Math.min(UA + FA - 0.5, Math.hypot(dx, dy)));
  const phi = Math.atan2(dx, dy); // from straight down, + = forward
  const a1 = Math.acos(Math.max(-1, Math.min(1, (UA * UA + d * d - FA * FA) / (2 * UA * d))));
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, (UA * UA + FA * FA - d * d) / (2 * UA * FA))));
  const deg = 180 / Math.PI;
  return {sh: (phi - a1) * deg - p.lean, el: bend * deg};
}
