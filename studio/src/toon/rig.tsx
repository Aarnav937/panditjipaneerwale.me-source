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
  hairStyle: 'short' | 'bun' | 'curly' | 'helmet' | 'side';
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
  heavy?: number; // 0..1 fuller build: broad shoulders, round belly, round face
  stubble?: string; // short beard shadow colour
  tilak?: boolean; // chandan teeka on the forehead
  glow?: boolean; // warm radiance around the face
  age?: boolean; // smile lines
  trimMoustache?: boolean;
  collar?: 'band'; // mandarin collar with button placket
  sandals?: boolean;
  watch?: boolean;
  ring?: boolean;
}

/** body proportions (shared by the renderer and the IK) */
export function dims(look: Look) {
  const k = look.child ? 0.68 : 1;
  const hv = look.heavy ?? 0;
  return {
    k, hv,
    T: 178 * k, UA: 108 * k, FA: 100 * k, TH: 158 * k, SH: 150 * k,
    sw: 116 * k * (1 + 0.14 * hv), ww: 96 * k * (1 + 0.42 * hv), bw: 116 * k * (1 + 0.36 * hv),
  };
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
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const D = dims(look); // child proportions: shorter limbs, bigger head ratio
  const {k, hv, T, UA, FA, TH, SH} = D;
  const H = look.child ? 1.12 : 1;
  const lw = 1 + 0.32 * hv; // limb girth
  const aw = 1 + 0.22 * hv;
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
        <path d={capsule(TH, 44 * k * lw, 36 * k * lw)} fill={g('legs')} stroke={tone(legCol, 0.5)} strokeOpacity={0.35} strokeWidth={1.5} />
        <g transform={`translate(0 ${TH}) ${RK(sitKnee)}`}>
          <path d={capsule(SH, 35 * k * lw, 27 * k * lw)} fill={g(look.child ? 'skinlimb' : 'legs')} stroke={tone(shinCol, 0.5)} strokeOpacity={0.35} strokeWidth={1.5} />
          {look.child ? <path d={`M ${-19 * k} 0 L ${19 * k} 0 L ${18 * k} ${-28 * k} L ${-18 * k} ${-28 * k} Z`} fill="none" /> : null}
          {look.collar === 'band' ? (
            <g stroke={tone(legCol, 0.78)} strokeWidth={2} fill="none" opacity={0.8}>
              {[0, 1, 2, 3].map((i) => <path key={i} d={`M ${-13 * lw} ${SH - 34 + i * 9} Q 0 ${SH - 30 + i * 9} ${13 * lw} ${SH - 34 + i * 9}`} />)}
            </g>
          ) : null}
          {/* shoe */}
          {look.sandals ? (
            <g transform={`translate(0 ${SH + 4 * k})`}>
              <path d={`M ${-13 * k} ${-12 * k} C ${-16 * k} ${4 * k} ${-12 * k} ${10 * k} 0 ${10 * k} L ${42 * k} ${10 * k} C ${50 * k} ${10 * k} ${50 * k} ${-1 * k} ${38 * k} ${-3 * k} L ${12 * k} ${-12 * k} Z`} fill={tone(look.skin, front ? 1 : 0.85)} />
              <path d={`M ${-15 * k} ${10 * k} L ${50 * k} ${10 * k} L ${50 * k} ${15 * k} L ${-15 * k} ${15 * k} Z`} fill={front ? '#f4f2ee' : '#d8d5cf'} />
              <path d={`M ${4 * k} ${-9 * k} L ${30 * k} ${-4 * k} L ${32 * k} ${8 * k} L ${2 * k} ${8 * k} Z`} fill={front ? '#fbfaf7' : '#dedbd5'} stroke="#cfcac2" strokeWidth={1.2} />
            </g>
          ) : (
          <g transform={`translate(0 ${SH + 4 * k}) ${R(-(sitKnee - sitHip) * 0.0)}`}>
            <path d={`M ${-14 * k} ${-10 * k} C ${-16 * k} ${6 * k} ${-12 * k} ${12 * k} 0 ${12 * k} L ${44 * k} ${12 * k} C ${52 * k} ${12 * k} ${52 * k} ${-2 * k} ${40 * k} ${-4 * k} L ${14 * k} ${-12 * k} Z`} fill={front ? tone(look.shoe, 1.05) : tone(look.shoe, 0.8)} />
            <path d={`M ${-14 * k} ${8 * k} L ${48 * k} ${8 * k}`} stroke={tone(look.shoe, 0.5)} strokeWidth={3 * k} />
          </g>
          )}
        </g>
      </g>
    );
  };

  const hand = (front: boolean) => (
    <g transform={`scale(${aw})`}>
      <path d={`M ${-12 * k} 0 C ${-15 * k} ${14 * k} ${-11 * k} ${30 * k} 0 ${31 * k} C ${11 * k} ${30 * k} ${14 * k} ${14 * k} ${12 * k} 0 Z`} fill={g('skinlimb')} />
      <path d={`M ${9 * k} ${6 * k} C ${18 * k} ${10 * k} ${18 * k} ${18 * k} ${12 * k} ${22 * k}`} stroke={tone(look.skin, 0.75)} strokeWidth={6 * k} strokeLinecap="round" fill="none" />
      {look.ring && front ? <rect x={-6 * k} y={20 * k} width={10 * k} height={4 * k} rx={2} fill="#e3b341" stroke="#9c7420" strokeWidth={0.8} /> : null}
    </g>
  );

  const arm = (sh: number, el: number, front: boolean) => (
    <g transform={R(sh)}>
      <path d={capsule(UA, 36 * k * aw, 30 * k * aw)} fill={g('arm')} stroke={tone(armCol, 0.5)} strokeOpacity={0.3} strokeWidth={1.5} />
      <g transform={`translate(0 ${UA}) ${R(el)}`}>
        <path d={capsule(FA, 29 * k * aw, 24 * k * aw)} fill={g(look.sleeves === 'full' ? 'arm' : 'skinlimb')} stroke={tone(foreCol, 0.5)} strokeOpacity={0.3} strokeWidth={1.5} />
        {look.watch && !front ? <rect x={-14 * k * aw} y={FA - 12 * k} width={28 * k * aw} height={11 * k} rx={3} fill="#1d1d20" /> : null}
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
          {hand(front)}
        </g>
      </g>
    </g>
  );

  // ---------------- torso / clothes (origin at hips, y up negative)
  const {sw, ww, bw} = D; // shoulder, waist, belly widths
  const hem = look.topStyle === 'kurta' || look.topStyle === 'kurti' ? 150 * k : look.topStyle === 'jacket' ? 30 * k : 18 * k;
  const hw = (look.topStyle === 'kurta' || look.topStyle === 'kurti' ? 128 * k : 100 * k) * (1 + 0.3 * hv);
  const heavyTorso = `M ${-sw / 2} ${-T + 10 * k} C ${-sw / 2} ${-T - 8 * k} ${sw / 2} ${-T - 8 * k} ${sw / 2} ${-T + 10 * k} C ${sw / 2 + 8 * k} ${-T * 0.62} ${bw / 2 + 2 * k} ${-T * 0.5} ${bw / 2} ${-T * 0.3} C ${bw / 2 - 2 * k} ${-T * 0.1} ${ww / 2 + 4 * k} ${-T * 0.02} ${ww / 2} 0 L ${hw / 2} ${hem} C ${hw / 4} ${hem + 8 * k} ${-hw / 4} ${hem + 8 * k} ${-hw / 2} ${hem} L ${-ww / 2} 0 C ${-ww / 2 - 4 * k} ${-T * 0.02} ${-bw / 2 + 2 * k} ${-T * 0.1} ${-bw / 2} ${-T * 0.3} C ${-bw / 2 - 2 * k} ${-T * 0.5} ${-sw / 2 - 8 * k} ${-T * 0.62} ${-sw / 2} ${-T + 10 * k} Z`;
  const torsoPath = hv > 0 ? heavyTorso : `M ${-sw / 2} ${-T + 10 * k} C ${-sw / 2} ${-T - 6 * k} ${sw / 2} ${-T - 6 * k} ${sw / 2} ${-T + 10 * k} C ${sw / 2 + 4 * k} ${-T * 0.5} ${ww / 2 + 2 * k} ${-T * 0.2} ${ww / 2} 0 L ${hw / 2} ${hem} C ${hw / 4} ${hem + 8 * k} ${-hw / 4} ${hem + 8 * k} ${-hw / 2} ${hem} L ${-ww / 2} 0 C ${-ww / 2 - 2 * k} ${-T * 0.2} ${-sw / 2 - 4 * k} ${-T * 0.5} ${-sw / 2} ${-T + 10 * k} Z`;

  // ---------------- head
  const hh = 106 * k * H * (1 + 0.1 * hv); // head height
  const hwid = 84 * k * H * (1 + 0.12 * hv);
  const turn = Math.max(-1, Math.min(1, p.turn));
  const fx = turn * 15 * k * H;
  const eyeY = -hh * 0.5;
  const eyeGap = 18 * k * H * (1 + 0.08 * hv) * (1 - 0.3 * Math.abs(turn));
  const sq = Math.max(0, Math.min(1, (p.smile - 0.45) / 0.5)) * (hv > 0 ? 1 : 0.55) * (1 - p.blink); // smiling eyes
  // almond eyes: off-white sclera clipped to the lids, brown iris with a catchlight,
  // lash line, a soft lid crease; smiling pushes the lower lid up (crinkled eyes)
  const eye = (side: number) => {
    const far = side === 1 ? 1 - 0.35 * Math.max(0, turn) : 1 - 0.35 * Math.max(0, -turn);
    const ex = fx + side * eyeGap;
    const o = 1 - p.blink;
    const ew = 10 * k * H;
    const uh = 7.2 * k * H * o;
    const lh = 4.8 * k * H * o * (1 - 0.6 * sq);
    const oc = -1.4 * k; // outer corner lift
    const cid = `${uid}-e${side}`;
    const alm = `M ${-ew} 0 C ${-ew * 0.45} ${-uh * 1.3} ${ew * 0.45} ${-uh * 1.32} ${ew} ${oc} C ${ew * 0.5} ${lh * 1.05} ${-ew * 0.45} ${lh * 1.12} ${-ew} 0 Z`;
    const top = `M ${-ew - 0.5 * k} ${0.4 * k} C ${-ew * 0.45} ${-uh * 1.3} ${ew * 0.45} ${-uh * 1.32} ${ew + 1.6 * k} ${oc - 0.8 * k}`;
    const ix = p.look * 2.6 * k * side;
    const skinLine = tone(look.skin, 0.66);
    return (
      <g transform={`translate(${ex} ${eyeY}) scale(${side * far} 1)`}>
        {o > 0.12 ? (
          <>
            <clipPath id={cid}>
              <path d={alm} />
            </clipPath>
            <path d={alm} fill="#f1e8de" />
            <g clipPath={`url(#${cid})`}>
              <circle cx={ix} cy={0.4 * k} r={5.9 * k * H} fill={`url(#${id}-iris)`} />
              <circle cx={ix} cy={0.4 * k} r={2.5 * k * H} fill="#0c0604" />
              <circle cx={ix - 1.7 * k * side} cy={-1.5 * k} r={1.25 * k * H} fill="#fff" opacity={0.95} />
              <path d={top} stroke="rgba(70,35,20,0.35)" strokeWidth={4.5 * k} fill="none" />
            </g>
            <path d={top} stroke="#1f130d" strokeWidth={2.5 * k} fill="none" strokeLinecap="round" />
            <path d={`M ${-ew * 0.7} ${lh * 0.7} C ${-ew * 0.2} ${lh * 1.12} ${ew * 0.4} ${lh * 1.05} ${ew * 0.92} ${oc * 0.3}`} stroke={skinLine} strokeWidth={1.1 * k} fill="none" opacity={0.55} />
          </>
        ) : (
          <path d={`M ${-ew} 0 Q 0 ${3.2 * k} ${ew + 1.4 * k} ${oc}`} stroke="#1f130d" strokeWidth={2.4 * k} fill="none" strokeLinecap="round" />
        )}
        {/* lid crease (a little hooded on fuller faces) */}
        <path d={`M ${-ew * 0.75} ${-uh * 0.95 - 3.2 * k} C ${-ew * 0.2} ${-uh * 1.25 - 4.2 * k} ${ew * 0.45} ${-uh * 1.2 - 4 * k} ${ew * 0.95} ${oc - 2.4 * k}`} stroke={skinLine} strokeWidth={1.2 * k} fill="none" opacity={0.45 + 0.2 * hv} />
        {sq > 0.15 ? (
          <path d={`M ${-ew * 0.6} ${lh + 3.4 * k} Q ${ew * 0.1} ${lh + 6 * k} ${ew * 0.85} ${lh + 1.6 * k}`} stroke={skinLine} strokeWidth={1.1 * k} fill="none" opacity={0.35 * sq} />
        ) : null}
        {look.age && sq > 0.2 ? (
          <g stroke={skinLine} strokeWidth={1 * k} fill="none" opacity={0.38 * sq} strokeLinecap="round">
            <path d={`M ${ew + 2.4 * k} ${oc - 1 * k} q ${3 * k} ${-1.4 * k} ${5 * k} ${-3.2 * k}`} />
            <path d={`M ${ew + 2.8 * k} ${oc + 1.6 * k} q ${3.2 * k} ${0.4 * k} ${5.4 * k} ${0.2 * k}`} />
          </g>
        ) : null}
      </g>
    );
  };
  // tapered brows: full at the inner end, thinning and arching outward
  const brow = (side: number) => {
    const ex = fx + side * eyeGap;
    const a = -p.brow * 8 + 2;
    const col = look.hairStyle === 'helmet' ? '#2a1a12' : tone(look.hair, 1.05);
    const th = 1 + 0.25 * hv;
    return (
      <g transform={`translate(${ex} ${eyeY - 11.5 * k * H - p.brow * 3.2}) scale(${side} 1) rotate(${a})`}>
        <path d={`M ${-10 * k} ${2 * k * th} C ${-6 * k} ${-2.6 * k * th} ${4 * k} ${-4.4 * k} ${11.5 * k} ${-0.6 * k} C ${4 * k} ${-1.8 * k} ${-5 * k} ${0.2 * k} ${-9.6 * k} ${4.4 * k * th} Z`} fill={col} />
      </g>
    );
  };
  const mouthY = -hh * 0.2;
  const mouth = () => {
    const mw = 11 * k * H * (1 + 0.25 * hv) * (1 - 0.25 * Math.abs(turn));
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
    const c = p.smile * (6 + 3 * hv) * k;
    const lc = look.lips ?? tone(look.skin, 0.5);
    return (
      <g transform={`translate(${fx + turn * 3} ${mouthY})`}>
        <path d={`M ${-mw} ${-c * 0.35} Q 0 ${c} ${mw} ${-c * 0.35}`} stroke={lc} strokeWidth={2.8 * k} strokeLinecap="round" fill="none" />
        {p.smile > 0.3 ? (
          <g stroke={lc} strokeWidth={1.8 * k} strokeLinecap="round" fill="none" opacity={0.7}>
            <path d={`M ${-mw} ${-c * 0.35} q ${-2.4 * k} ${-1.2 * k} ${-3.4 * k} ${-2.6 * k}`} />
            <path d={`M ${mw} ${-c * 0.35} q ${2.4 * k} ${-1.2 * k} ${3.4 * k} ${-2.6 * k}`} />
          </g>
        ) : null}
        <path d={`M ${-mw * 0.5} ${c * 0.75 + 3 * k} Q 0 ${c * 0.75 + 6 * k} ${mw * 0.5} ${c * 0.75 + 3 * k}`} stroke={tone(look.skin, 0.7)} strokeWidth={2 * k} fill="none" opacity={0.5} filter="url(#blur2)" />
      </g>
    );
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
      case 'side': {
        const tips = 7;
        let d = `M ${-hwid / 2 - 3} ${-hh * 0.5} C ${-hwid / 2 - 6} ${-hh * 0.86} ${-hwid * 0.42} ${-hh * 1.02} ${-hwid * 0.36} ${-hh * 1.06}`;
        for (let i = 1; i <= tips; i++) {
          const x = -hwid * 0.36 + (i / tips) * hwid * 0.84;
          const y = -hh * (1.08 + 0.015 * Math.sin(i * 2.3)) + (i / tips) * hh * 0.07;
          d += ` Q ${x - hwid * 0.06} ${y - hh * 0.035} ${x} ${y}`;
        }
        d += ` C ${hwid / 2 + 6} ${-hh * 0.96} ${hwid / 2 + 4} ${-hh * 0.72} ${hwid / 2 + 1} ${-hh * 0.56}`;
        d += ` C ${hwid * 0.44} ${-hh * 0.7} ${hwid * 0.3} ${-hh * 0.8} ${fx + hwid * 0.12} ${-hh * 0.82}`;
        d += ` C ${fx - hwid * 0.1} ${-hh * 0.86} ${-hwid * 0.3} ${-hh * 0.8} ${-hwid * 0.4} ${-hh * 0.7} C ${-hwid * 0.44} ${-hh * 0.62} ${-hwid / 2 + 6} ${-hh * 0.56} ${-hwid / 2 + 4} ${-hh * 0.48} Z`;
        return (
          <g>
            <path d={d} fill={look.hair} />
            <g stroke={tone(look.hair, 1.5)} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.3}>
              <path d={`M ${-hwid * 0.2} ${-hh * 0.9} Q ${0} ${-hh * 1.0} ${hwid * 0.22} ${-hh * 0.96}`} />
              <path d={`M ${-hwid * 0.3} ${-hh * 0.82} Q ${-hwid * 0.05} ${-hh * 0.94} ${hwid * 0.1} ${-hh * 0.9}`} />
            </g>
          </g>
        );
      }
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

  const ear = (side: number) => <ellipse cx={side * (hwid / 2 - 2 + 6 * hv)} cy={-hh * 0.47} rx={6 * k * H} ry={10 * k * H} fill={tone(look.skin, 0.92)} />;

  const head = (
    <g transform={`translate(0 ${-T - 14 * k + 8 * k * hv}) ${R(-p.head)}`}>
      {/* neck */}
      <path d={capsule(18 * k, 30 * k * (1 + 0.4 * hv), 32 * k * (1 + 0.45 * hv))} transform={`translate(0 ${-14 * k})`} fill={tone(look.skin, 0.82)} />
      <g transform={`translate(0 ${-6 * k})`}>
        {look.glow ? <circle cx={0} cy={-hh * 0.55} r={hh * 1.35} fill={`url(#${id}-tej)`} style={{mixBlendMode: 'screen'}} /> : null}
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
          d={hv > 0
            ? `M 0 ${-hh} C ${hwid * 0.64} ${-hh} ${hwid * 0.63} ${-hh * 0.32} ${hwid * 0.46} ${-hh * 0.1} C ${hwid * 0.3} ${hh * 0.07} ${-hwid * 0.3} ${hh * 0.07} ${-hwid * 0.46} ${-hh * 0.1} C ${-hwid * 0.63} ${-hh * 0.32} ${-hwid * 0.64} ${-hh} 0 ${-hh} Z`
            : `M 0 ${-hh} C ${hwid * 0.62} ${-hh} ${hwid * 0.56} ${-hh * 0.28} ${hwid * 0.36} ${-hh * 0.08} C ${hwid * 0.2} ${hh * 0.02} ${-hwid * 0.2} ${hh * 0.02} ${-hwid * 0.36} ${-hh * 0.08} C ${-hwid * 0.56} ${-hh * 0.28} ${-hwid * 0.62} ${-hh} 0 ${-hh} Z`}
          transform={`translate(${turn * 4} 0)`}
          fill={g('skinhead')}
        />
        {hv > 0 ? <path d={`M ${-hwid * 0.24} ${hh * 0.02} Q ${turn * 6} ${hh * 0.11} ${hwid * 0.24} ${hh * 0.02}`} stroke={tone(look.skin, 0.78)} strokeWidth={2} fill="none" opacity={0.55} /> : null}
        {look.stubble ? (
          <path
            transform={`translate(${fx * 0.5} 0)`}
            d={`M ${-hwid * 0.44} ${-hh * 0.32} C ${-hwid * 0.42} ${-hh * 0.06} ${-hwid * 0.26} ${hh * 0.05} 0 ${hh * 0.06} C ${hwid * 0.26} ${hh * 0.05} ${hwid * 0.42} ${-hh * 0.06} ${hwid * 0.44} ${-hh * 0.32} C ${hwid * 0.3} ${-hh * 0.2} ${hwid * 0.16} ${-hh * 0.3} 0 ${-hh * 0.3} C ${-hwid * 0.16} ${-hh * 0.3} ${-hwid * 0.3} ${-hh * 0.2} ${-hwid * 0.44} ${-hh * 0.32} Z`}
            fill={look.stubble}
            opacity={0.12}
            filter="url(#blur2)"
          />
        ) : null}
        {look.glow ? (
          <g fill="#fff8e6" style={{mixBlendMode: 'screen'}} filter="url(#blur4)">
            <ellipse cx={fx - hwid * 0.08} cy={-hh * 0.74} rx={hwid * 0.2} ry={hh * 0.06} opacity={0.35} />
            <ellipse cx={fx - hwid * 0.26} cy={-hh * 0.36} rx={hwid * 0.08} ry={hh * 0.05} opacity={0.3} />
          </g>
        ) : null}
        {look.age && p.smile > 0.3 ? (
          <g stroke={tone(look.skin, 0.72)} strokeWidth={1.6} fill="none" opacity={0.45 * Math.min(1, p.smile)}>
            <path d={`M ${fx - 11 * k} ${-hh * 0.34} Q ${fx - 16 * k} ${-hh * 0.28} ${fx - 15 * k} ${-hh * 0.22}`} />
            <path d={`M ${fx + 11 * k} ${-hh * 0.34} Q ${fx + 16 * k} ${-hh * 0.28} ${fx + 15 * k} ${-hh * 0.22}`} />
          </g>
        ) : null}
        {/* cheek warmth */}
        <g filter="url(#blur4)">
          <ellipse cx={fx + eyeGap * 1.35} cy={-hh * 0.3} rx={10 * k} ry={6 * k} fill="#e07a6a" opacity={0.16} />
          <ellipse cx={fx - eyeGap * 1.35} cy={-hh * 0.3} rx={10 * k} ry={6 * k} fill="#e07a6a" opacity={0.16 * (1 - Math.max(0, turn))} />
        </g>
        {eye(-1)}
        {eye(1)}
        {brow(-1)}
        {brow(1)}
        {look.tilak ? (
          <g transform={`translate(${fx} 0)`}>
            <path d={`M ${-3.6 * k} ${-hh * 0.61} C ${-4 * k} ${-hh * 0.67} ${-2.4 * k} ${-hh * 0.73} 0 ${-hh * 0.76} C ${2.4 * k} ${-hh * 0.73} ${4 * k} ${-hh * 0.67} ${3.6 * k} ${-hh * 0.61} C ${2.4 * k} ${-hh * 0.58} ${-2.4 * k} ${-hh * 0.58} ${-3.6 * k} ${-hh * 0.61} Z`} fill="#f2a83a" opacity={0.75} />
            <path d={`M ${-1.6 * k} ${-hh * 0.61} L 0 ${-hh * 0.73} L ${1.6 * k} ${-hh * 0.61} Z`} fill="#e0441e" />
            <circle cx={0} cy={-hh * 0.605} r={1.9 * k} fill="#c0161c" />
          </g>
        ) : null}
        {/* nose */}
        <path d={`M ${fx + turn * 7} ${-hh * 0.42} Q ${fx + turn * 12 + 5 * k} ${-hh * 0.3} ${fx + turn * 7 - 1} ${-hh * 0.29}`} stroke={tone(look.skin, 0.62)} strokeWidth={2.4 * k} fill="none" strokeLinecap="round" />
        {look.moustache && look.trimMoustache ? (
          <path transform={`translate(${fx + turn * 4} ${-hh * 0.265})`} d={`M ${-14 * k} ${3 * k} C ${-9 * k} ${-3 * k} ${-3 * k} ${-3 * k} 0 ${-1 * k} C ${3 * k} ${-3 * k} ${9 * k} ${-3 * k} ${14 * k} ${3 * k} C ${7 * k} ${1 * k} ${3 * k} ${1.5 * k} 0 ${1.5 * k} C ${-3 * k} ${1.5 * k} ${-7 * k} ${1 * k} ${-14 * k} ${3 * k} Z`} fill={look.moustache} opacity={0.45} filter="url(#blur2)" />
        ) : look.moustache ? (
          <path opacity={look.trimMoustache ? 0.8 : 1} transform={`translate(${fx + turn * 4} ${-hh * (look.trimMoustache ? 0.27 : 0.255)}) scale(${look.trimMoustache ? 1.05 : 1} ${look.trimMoustache ? 0.5 : 1})`} d={`M ${-15 * k} ${4 * k} C ${-10 * k} ${-5 * k} ${-3 * k} ${-4 * k} 0 ${-1 * k} C ${3 * k} ${-4 * k} ${10 * k} ${-5 * k} ${15 * k} ${4 * k} C ${8 * k} ${1 * k} ${3 * k} ${2 * k} 0 ${2 * k} C ${-3 * k} ${2 * k} ${-8 * k} ${1 * k} ${-15 * k} ${4 * k} Z`} fill={look.moustache} />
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
        <radialGradient id={`${id}-iris`} cx="0.45" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#7a4a2c" />
          <stop offset="0.7" stopColor="#3e2414" />
          <stop offset="1" stopColor="#1e1008" />
        </radialGradient>
        <radialGradient id={`${id}-tej`}>
          <stop offset="0" stopColor="#fff2c2" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#ffd77a" stopOpacity="0.3" />
          <stop offset="1" stopColor="#ffc24a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-belly`} cx="0.42" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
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
      <ellipse cx={10} cy={2} rx={(look.child ? 62 : 86 * (1 + 0.3 * hv)) * (1 - p.sit * 0.2)} ry={13} fill="rgba(0,0,0,0.28)" />
      <g transform={`translate(0 ${hipY})`}>
        <g transform={R(p.lean)}>
          <g transform={`translate(${-sw * 0.4} ${-T + 18 * k})`} opacity={0.92}>{arm(p.shB, p.elB, false)}</g>
        </g>
        <g>{leg(p.hipB, p.knB, false)}</g>
        <g>{leg(p.hipF, p.knF, true)}</g>
        <g transform={R(p.lean)}>
          <path d={torsoPath} fill={g('top')} stroke={tone(look.top, 0.5)} strokeOpacity={0.35} strokeWidth={1.5} />
          <path d={torsoPath} fill="url(#torso-shade)" />
          {hv > 0 ? null : look.topStyle === 'kurta' || look.topStyle === 'kurti' ? (
            <g stroke={tone(look.top, 0.72)} strokeWidth={2.2} fill="none" opacity={0.6} strokeLinecap="round">
              <path d={`M ${-ww * 0.3} ${10 * k} Q ${-ww * 0.34} ${hem * 0.5} ${-hw * 0.32} ${hem - 4 * k}`} />
              <path d={`M ${ww * 0.18} ${14 * k} Q ${ww * 0.24} ${hem * 0.55} ${hw * 0.24} ${hem - 2 * k}`} />
              <path d={`M ${-sw * 0.3} ${-T * 0.42} Q ${-sw * 0.18} ${-T * 0.3} ${-sw * 0.28} ${-T * 0.18}`} />
            </g>
          ) : (
            <path d={`M ${-ww * 0.25} ${-T * 0.2} Q ${-ww * 0.1} ${-T * 0.12} ${-ww * 0.2} ${-4 * k}`} stroke={tone(look.top, 0.75)} strokeWidth={2} fill="none" opacity={0.5} />
          )}
          {/* collar / placket */}
          {look.collar === 'band' ? null : look.topStyle === 'kurta' || look.topStyle === 'kurti' ? (
            <path d={`M ${-12 * k} ${-T + 2 * k} L 0 ${-T + 30 * k} L ${12 * k} ${-T + 2 * k} M 0 ${-T + 30 * k} L 0 ${-T + 80 * k}`} stroke={tone(look.top, 0.6)} strokeWidth={2.5} fill="none" />
          ) : null}
          {hv > 0 ? (
            <g>
              <ellipse cx={bw * 0.1} cy={-T * 0.3} rx={bw * 0.4} ry={T * 0.3} fill={`url(#${id}-belly)`} />
              <path d={`M ${-ww * 0.4} ${-T * 0.02} Q ${ww * 0.05} ${T * 0.08} ${ww * 0.42} ${-T * 0.03}`} stroke={tone(look.top, 0.75)} strokeWidth={6} fill="none" opacity={0.35} filter="url(#blur2)" />
              <path d={`M ${ww * 0.1} ${8 * k} Q ${ww * 0.16} ${hem * 0.5} ${hw * 0.2} ${hem - 4 * k}`} stroke={tone(look.top, 0.78)} strokeWidth={4} fill="none" opacity={0.35} filter="url(#blur2)" />
            </g>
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
          {look.collar === 'band' ? (
            <g>
              <path d={`M ${-19 * k * aw} ${-T + 4 * k} Q 0 ${-T + 14 * k} ${19 * k * aw} ${-T + 4 * k} L ${18 * k * aw} ${-T - 8 * k} Q 0 ${-T + 2 * k} ${-18 * k * aw} ${-T - 8 * k} Z`} fill={tone(look.top, 0.9)} stroke={tone(look.top, 0.6)} strokeWidth={1.5} />
              <path d={`M ${3 * k} ${-T + 10 * k} L ${3 * k} ${-T + 96 * k}`} stroke={tone(look.top, 0.62)} strokeWidth={2.2} />
              {[30, 56, 82].map((y) => <circle key={y} cx={-1 * k} cy={-T + y * k} r={3 * k} fill={tone(look.top, 0.7)} />)}
            </g>
          ) : null}
          <g transform={`translate(${sw * 0.4} ${-T + 18 * k})`}>{arm(p.shF, p.elF, true)}</g>
        </g>
      </g>
    </g>
  );
};

// ------------------------------------------------------------ 2-bone IK
/** shoulder + elbow angles that put a hand at world point (tx, ty) */
export function reach(look: Look, p: Pose, tx: number, ty: number, front = true): {sh: number; el: number} {
  const {k, T, UA, TH, SH, sw} = dims(look);
  const FA = dims(look).FA + 16 * k;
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
