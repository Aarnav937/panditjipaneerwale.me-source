import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame} from 'remotion';
import '../ad/fonts';
import {Captions, Grade, Steam} from '../ad/Overlays';
import {EndCard} from '../ad/EndCard';
import {Character, reach} from './rig';
import type {Pose} from './rig';
import {KID, PANDIT, PRIYA, RIDER, blink, clamp01, idle, jump, kf, mouth, noise, pose, run, walk} from './anim';
import type {ToonWords} from './anim';
import {Bag, Defs, Dust, Palm, Paneer, Patila, Phone, Plate, Rays, Skyline, Tikka, at} from './sets';
import type {Cam} from './sets';

export interface ToonProps {
  slug: string;
  words: ToonWords | null;
  captions: boolean;
  audio: boolean;
  [key: string]: unknown;
}

const XF = 8; // crossfade frames
const lerpA = (a: number, b: number, t: number) => a + (b - a) * t;
const W = 1080;
const H = 1920;

// ---------------------------------------------------------------- helpers
interface SceneCtx {f: number; g: number; dur: number; w: ToonWords; t: number}
type SceneFn = React.FC<SceneCtx>;

const Svg: React.FC<{children: React.ReactNode; bg?: string}> = ({children, bg}) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0, background: bg}}>
    <Defs />
    {children}
  </svg>
);

const wordAt = (w: ToonWords, re: RegExp, from = 0) => {
  const x = w.words.find((q) => q.start >= from - 0.05 && re.test(q.text.toLowerCase()));
  return x ? Math.round(x.start * 30) : null;
};

const Fade: React.FC<{children: React.ReactNode; dur: number}> = ({children, dur}) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, XF, dur - 1, dur + XF], [0, 1, 1, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return <AbsoluteFill style={{opacity: o}}>{children}</AbsoluteFill>;
};

// floor + wall interior shell
const Room: React.FC<{cam: Cam; wall: string; wall2: string; floor: string; floorY: number; children?: React.ReactNode}> = ({cam, wall, wall2, floor, floorY, children}) => (
  <g transform={at(cam, 1.6)}>
    <rect x={-400} y={-400} width={1880} height={floorY + 400} fill={wall} />
    <rect x={-400} y={floorY - 420} width={1880} height={420} fill={wall2} />
    <rect x={-400} y={floorY - 424} width={1880} height={8} fill="rgba(0,0,0,0.12)" />
    <rect x={-400} y={floorY} width={1880} height={1400} fill={floor} />
    <rect x={-400} y={floorY} width={1880} height={40} fill="rgba(0,0,0,0.18)" filter="url(#blur8)" />
    {children}
  </g>
);

// ================================================================ SCENES
// L0 — dawn over the city
const Dawn: SceneFn = ({f, dur, t}) => {
  const p = clamp01(f / Math.max(1, dur));
  const cam: Cam = {x: kf(f, [[0, -30], [dur, 30]]), y: kf(f, [[0, 40], [dur, -10]]), z: kf(f, [[0, 1], [dur, 1.1]])};
  const sunY = interpolate(p, [0, 1], [1260, 1010]);
  const top = `rgb(${Math.round(30 + 60 * p)},${Math.round(40 + 50 * p)},${Math.round(90 + 40 * p)})`;
  return (
    <Svg>
      <defs>
        <linearGradient id="dawnsky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="0.45" stopColor="#d9786a" />
          <stop offset="0.62" stopColor="#ffb36b" />
          <stop offset="0.72" stopColor="#ffe0a6" />
        </linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2a768" />
          <stop offset="1" stopColor="#3b4f74" />
        </linearGradient>
      </defs>
      <g transform={at(cam, 6)}>
        <rect x={-600} y={-600} width={2300} height={2000} fill="url(#dawnsky)" />
        {Array.from({length: 30}, (_, i) => (
          <circle key={i} cx={(i * 137) % 1300 - 100} cy={(i * 71) % 520} r={1.6} fill="#fff" opacity={(1 - p) * 0.8} />
        ))}
        <circle cx={600} cy={sunY} r={260} fill="url(#glow)" opacity={0.9} />
        <circle cx={600} cy={sunY} r={78} fill="#fff1c9" />
        {[0, 1, 2].map((i) => (
          <ellipse key={i} cx={(i * 420 + t * 12) % 1500 - 200} cy={520 + i * 120} rx={260} ry={22} fill="#ffd2b0" opacity={0.35} filter="url(#blur8)" />
        ))}
      </g>
      <g transform={at(cam, 3.5)} filter="url(#blur4)">
        <Skyline base={1300} c="#8a6a8c" lit={0} seed={3} scale={0.8} count={18} />
      </g>
      <g transform={at(cam, 2.2)} filter="url(#blur2)">
        <Skyline base={1320} c="#4a3a5c" lit={0.35 * (1 - p)} seed={7} scale={1.05} count={14} />
      </g>
      <g transform={at(cam, 1.5)}>
        <rect x={-400} y={1318} width={1900} height={900} fill="url(#sea)" />
        {Array.from({length: 18}, (_, i) => (
          <rect key={i} x={600 - 60 + Math.sin(t * 2 + i) * 30 - (i * 6)} y={1340 + i * 26} width={120 + i * 12} height={4} fill="#ffe3b0" opacity={0.6 - i * 0.03} />
        ))}
      </g>
      <g transform={at(cam, 1)}>
        <rect x={-300} y={1560} width={1700} height={500} fill="#1d1622" />
        <Palm x={90} y={1580} h={520} c="#1d1622" sway={Math.sin(t * 0.8) * 10} />
        <Palm x={990} y={1590} h={440} c="#1d1622" sway={Math.sin(t * 0.8 + 1) * 10} />
        <Palm x={860} y={1600} h={300} c="#241b2a" sway={Math.sin(t * 0.8 + 2) * 8} />
        {/* birds */}
        {[0, 1, 2, 3].map((i) => {
          const bx = -100 + ((f * (3 + i * 0.4) + i * 200) % 1300);
          const by = 640 + i * 50 + Math.sin(f / 9 + i) * 10;
          const wv = Math.sin(f / 3 + i) * 10;
          return <path key={i} d={`M ${bx - 18} ${by - wv} Q ${bx - 8} ${by - 6} ${bx} ${by} Q ${bx + 8} ${by - 6} ${bx + 18} ${by - wv}`} stroke="#2a1d2e" strokeWidth={3} fill="none" />;
        })}
      </g>
    </Svg>
  );
};

// Shop interior pieces, shared by L1 and L6
const ShopBack: React.FC<{cam: Cam; t: number}> = ({cam, t}) => (
  <>
    <Room cam={cam} wall="#f0dcc0" wall2="#e2c6a2" floor="#6e4a33" floorY={1500}>
      {/* window with morning light */}
      <rect x={-40} y={180} width={360} height={520} rx={10} fill="#ffe9bf" />
      <rect x={-40} y={180} width={360} height={520} rx={10} fill="none" stroke="#b58554" strokeWidth={22} />
      <path d="M 140 180 L 140 700 M -40 440 L 320 440" stroke="#b58554" strokeWidth={14} />
      {/* shelves with steel cans and jars */}
      {[480, 760].map((y, r) => (
        <g key={y}>
          <rect x={420} y={y} width={720} height={22} fill="url(#wood)" />
          <rect x={420} y={y + 22} width={720} height={18} fill="rgba(0,0,0,0.15)" filter="url(#blur4)" />
          {Array.from({length: 6}, (_, i) => (
            r === 0 ? (
              <g key={i} transform={`translate(${470 + i * 110} ${y})`}>
                <path d="M -32 0 L -36 -120 Q -36 -140 -16 -146 L -12 -170 L 12 -170 L 16 -146 Q 36 -140 36 -120 L 32 0 Z" fill="url(#steel)" />
              </g>
            ) : (
              <g key={i} transform={`translate(${470 + i * 110} ${y})`}>
                <rect x={-34} y={-120} width={68} height={120} rx={10} fill="rgba(255,250,235,0.5)" stroke="rgba(120,90,60,0.4)" strokeWidth={3} />
                <rect x={-30} y={-80} width={60} height={76} rx={6} fill={['#f6e9c8', '#f3d16b', '#fff7ea'][i % 3]} />
                <rect x={-38} y={-136} width={76} height={18} rx={4} fill="#b0322a" />
              </g>
            )
          ))}
        </g>
      ))}
      {/* sign */}
      <g transform="translate(780 260)">
        <rect x={-300} y={-80} width={600} height={160} rx={18} fill="#7a1a10" />
        <rect x={-288} y={-68} width={576} height={136} rx={12} fill="none" stroke="#E9C46A" strokeWidth={3} />
        <text x={0} y={-8} fontSize={60} fontFamily="PlayfairAd" fontWeight={700} fill="#E9C46A" textAnchor="middle">Pandit Ji</text>
        <text x={0} y={48} fontSize={40} fontFamily="PlayfairAd" fontWeight={700} fill="#FFF4E6" textAnchor="middle">Paneer Wale</text>
      </g>
    </Room>
    <g transform={at(cam, 1.6)}>
      <Rays x={140} y={200} angle={-28} t={t} n={5} len={1600} op={0.9} />
    </g>
  </>
);

const Counter: React.FC<{cam: Cam; y: number}> = ({cam, y}) => (
  <g transform={at(cam, 0.9)}>
    <rect x={-300} y={y} width={1700} height={30} fill="#d8d2c8" />
    <rect x={-300} y={y} width={1700} height={8} fill="#fff" opacity={0.6} />
    <rect x={-300} y={y + 30} width={1700} height={900} fill="url(#wood)" />
    {Array.from({length: 8}, (_, i) => (
      <rect key={i} x={-300 + i * 230} y={y + 70} width={200} height={600} rx={8} fill="rgba(0,0,0,0.12)" />
    ))}
  </g>
);

// L1 — Pandit Ji makes fresh paneer
const Shop: SceneFn = ({f, dur, w, g, t}) => {
  const lift = wordAt(w, /paneer|पनीर/, w.lines[1].start) ?? g + dur * 0.55;
  const lf = f - (lift - g) + 6;
  const L = clamp01(lf / 14);
  const cam: Cam = {x: kf(f, [[0, 60], [dur, 0]]), y: kf(lf, [[0, 0], [20, -60]]), z: kf(lf, [[-40, 1.05], [0, 1.05], [20, 1.22]])};
  const potX = kf(lf, [[0, 380], [14, 250]]);
  const base: Pose = pose(idle(f, 1), {
    x: 640, y: 1600, s: 1.55, face: -1, turn: kf(lf, [[0, 0.55], [14, 0.1]]),
    head: kf(lf, [[0, 14], [14, -2]]), look: kf(lf, [[0, 0.8], [14, 0]]),
    smile: kf(lf, [[0, 0.4], [14, 0.95]]), brow: kf(lf, [[0, 0], [14, 0.5]]),
    lean: kf(lf, [[0, 10], [14, 0]]),
  });
  const stirT: [number, number] = [potX + 40 * Math.sin(f / 5), 1000 + 12 * Math.cos(f / 5)];
  const showT: [number, number] = [470 + Math.sin(f / 12) * 6, 960];
  const tgt = (a: [number, number], b: [number, number]) => [a[0] + (b[0] - a[0]) * L, a[1] + (b[1] - a[1]) * L] as const;
  const fT = tgt(stirT, showT);
  const fr = reach(PANDIT, base, fT[0], fT[1], true);
  const bk = reach(PANDIT, base, 600 - L * 60, 1170 - L * 150, false);
  const pj: Pose = {...base, shF: fr.sh, elF: fr.el, shB: bk.sh, elB: bk.el};
  return (
    <Svg>
      <ShopBack cam={cam} t={t} />
      <g transform={at(cam, 1)}>
        <Character look={PANDIT} pose={pj} ladle={L < 0.5} hold={L >= 0.5 ? {src: 'pjp/cut/paneer.png', w: 200, h: 99, dy: 44, dx: 14, rot: -4} : null} />
      </g>
      <Counter cam={cam} y={1240} />
      <g transform={at(cam, 0.9)}>
        <g transform={`translate(${potX} 1250)`}>
          <Patila x={0} y={0} w={330} t={t} />
        </g>
      </g>
      {L > 0.6 ? (
        <g transform={at(cam, 1)} style={{mixBlendMode: 'screen'}}>
          {[0, 1, 2].map((i) => {
            const s = clamp01((lf - 14 - i * 4) / 10);
            const a = Math.sin(s * Math.PI);
            return <path key={i} transform={`translate(${430 + i * 90} ${880 - i * 40}) scale(${0.4 + s})`} d="M 0 -26 L 6 -6 L 26 0 L 6 6 L 0 26 L -6 6 L -26 0 L -6 -6 Z" fill="#fff8e0" opacity={a} />;
          })}
        </g>
      ) : null}
    </Svg>
  );
};

// Home kitchen backdrop
const Kitchen: React.FC<{cam: Cam; t: number; fridgeOpen?: number}> = ({cam, t}) => (
  <>
    <Room cam={cam} wall="#f3e6d3" wall2="#dbe7e4" floor="#c8a98a" floorY={1520}>
      {/* upper cabinets */}
      <rect x={420} y={180} width={760} height={330} rx={8} fill="#5f8f86" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={440 + i * 250} y={200} width={230} height={290} rx={6} fill="#6d9e94" />
          <rect x={540 + i * 250} y={420} width={30} height={8} rx={4} fill="#d8c08a" />
        </g>
      ))}
      {/* window */}
      <rect x={-60} y={240} width={400} height={480} rx={8} fill="#cfe9f4" />
      <g opacity={0.8}>
        <Skyline base={720} c="#a9c4cf" lit={0} seed={21} scale={0.45} count={9} />
      </g>
      <rect x={-60} y={240} width={400} height={480} rx={8} fill="none" stroke="#fff" strokeWidth={22} />
      <path d="M 140 240 L 140 720" stroke="#fff" strokeWidth={14} />
      {/* plant */}
      <g transform="translate(280 760)">
        <path d="M -40 0 L 40 0 L 30 70 L -30 70 Z" fill="#c4683a" />
        {Array.from({length: 7}, (_, i) => (
          <ellipse key={i} cx={Math.cos(i) * 30} cy={-30 - (i % 3) * 22} rx={14} ry={36} transform={`rotate(${-50 + i * 17} ${Math.cos(i) * 30} ${-30 - (i % 3) * 22})`} fill={i % 2 ? '#3f8a4a' : '#5aa65d'} />
        ))}
      </g>
      {/* backsplash tiles */}
      {Array.from({length: 40}, (_, i) => (
        <rect key={i} x={360 + (i % 10) * 90} y={560 + Math.floor(i / 10) * 70} width={86} height={66} fill="#fff" opacity={0.35} />
      ))}
    </Room>
    <g transform={at(cam, 1.6)}>
      <Rays x={140} y={260} angle={-34} t={t} n={4} len={1500} op={0.8} />
      <Dust t={t} x={100} y={500} w={600} h={900} />
    </g>
  </>
);

const KitchenCounter: React.FC<{cam: Cam; y: number; t: number; veg?: boolean}> = ({cam, y, veg}) => (
  <g transform={at(cam, 0.9)}>
    <rect x={-300} y={y} width={1700} height={34} fill="#efe9e1" />
    <rect x={-300} y={y} width={1700} height={8} fill="#fff" />
    <rect x={-300} y={y + 34} width={1700} height={900} fill="#5f8f86" />
    {Array.from({length: 7}, (_, i) => (
      <g key={i}>
        <rect x={-280 + i * 250} y={y + 70} width={230} height={500} rx={8} fill="#6d9e94" />
        <rect x={-180 + i * 250} y={y + 100} width={30} height={8} rx={4} fill="#d8c08a" />
      </g>
    ))}
    {veg ? (
      <g transform={`translate(850 ${y + 4})`}>
        <rect x={-150} y={-22} width={300} height={22} rx={6} fill="#c79a62" />
        <circle cx={-80} cy={-46} r={26} fill="#3f9a3a" />
        <circle cx={-20} cy={-40} r={20} fill="#d23a2a" />
        <ellipse cx={50} cy={-38} rx={30} ry={18} fill="#d9b7d4" />
      </g>
    ) : null}
  </g>
);

// L2–L3 — Priya's kitchen; the kid runs in
const Home: SceneFn = ({f, dur, w, g, t}) => {
  const kidStart = Math.round(w.lines[3].start * 30) - g - 22;
  const kf0 = f - kidStart;
  const arrive = 26;
  const kx = kf(kf0, [[0, -260], [arrive, 330]], Easing.out(Easing.quad));
  const running = kf0 > 0 && kf0 < arrive;
  const jumping = kf0 >= arrive + 4;
  const cam: Cam = {x: kf(kf0, [[0, 80], [arrive, -30]]), y: 0, z: kf(f, [[0, 1.12], [dur, 1.02]])};
  const turnToKid = clamp01((kf0 - 4) / 10);
  const chop = Math.abs(Math.sin(f / 4));
  const facingKid = turnToKid > 0.5;
  const pb: Pose = pose(idle(f, 2), {
    x: 760, y: 1640, s: 1.5, face: facingKid ? -1 : 1, turn: facingKid ? 0.35 : 0.5,
    head: facingKid ? -4 : 14, look: facingKid ? 0.3 : 0.7, lean: facingKid ? 0 : 6,
    smile: 0.4 + turnToKid * 0.5, brow: turnToKid * 0.6,
    mouth: mouth(w, g + f, 'mom'),
  });
  const cF = facingKid ? reach(PRIYA, pb, 600, 1060) : reach(PRIYA, pb, 870, 1150 - chop * 36);
  const cB = facingKid ? {sh: 10, el: 30} : reach(PRIYA, pb, 800, 1170, false);
  const priya: Pose = {...pb, shF: cF.sh, elF: cF.el, shB: cB.sh, elB: cB.el};
  const kidP: Pose = pose(
    idle(f, 3),
    running ? run(kf0 / 11) : {},
    jumping ? jump(kf0 - arrive - 4) : {},
    {x: kx, y: 1680, s: 1.45, face: 1, turn: 0.45, smile: 0.95, brow: 0.8, mouth: mouth(w, g + f, 'kid'), look: 0.6, head: -6},
  );
  return (
    <Svg>
      <Kitchen cam={cam} t={t} />
      <g transform={at(cam, 1)}>
        <Character look={PRIYA} pose={priya} />
      </g>
      <KitchenCounter cam={cam} y={1190} t={t} veg />
      <g transform={at(cam, 0.95)}>
        <Character look={KID} pose={kidP} />
      </g>
    </Svg>
  );
};

// L4 — the fridge: no paneer!
const Fridge: SceneFn = ({f, dur, w, g, t}) => {
  const kh = (wordAt(w, /khatam|ख़त्म|खत्म/, w.lines[4].start) ?? g + dur * 0.6) - g;
  const open = kf(f, [[4, 0], [18, 1]], Easing.out(Easing.back(1.2)));
  const shock = clamp01((f - kh) / 4);
  const cam: Cam = {x: kf(f, [[0, 0], [kh, 40], [kh + 5, 140]]), y: kf(f, [[kh, 0], [kh + 5, -120]]), z: kf(f, [[0, 1], [kh, 1.08], [kh + 5, 1.38]], Easing.out(Easing.cubic))};
  const shake = shock > 0 && f - kh < 10 ? Math.sin(f * 3) * 6 * (1 - (f - kh) / 10) : 0;
  const ang = (open * 105 * Math.PI) / 180; // door swing
  const dw = 420 * Math.cos(ang);
  const dz = 40 * Math.sin(ang);
  const pf: Pose = pose(idle(f, 2), {
    x: 700, y: 1660, s: 1.5, face: -1, turn: 0.5,
    brow: shock * 1, mouth: shock * 0.7, smile: 0.2 - shock * 1.0, head: -shock * 6, lean: -shock * 6,
  });
  const openT: [number, number] = [kf(f, [[0, 520], [18, 470]]), 1000];
  const pF = shock > 0 ? reach(PRIYA, pf, 650, 830) : f < 22 ? reach(PRIYA, pf, openT[0], openT[1]) : {sh: 10, el: 20};
  const pB = shock > 0 ? reach(PRIYA, pf, 735, 845, false) : {sh: -6, el: 12};
  const priya: Pose = {...pf, shF: lerpA(10, pF.sh, f < 22 || shock > 0 ? 1 : 0.0), elF: pF.el, shB: pB.sh, elB: pB.el};
  const kid: Pose = pose(idle(f, 3), {x: 900, y: 1700, s: 1.45, face: -1, turn: 0.5, brow: shock, mouth: shock * 0.9, smile: 0.6 - shock * 1.3, shF: 40 + shock * 120, shB: 30 + shock * 120, elF: 60, elB: 60});
  return (
    <Svg>
      <g transform={`translate(${shake} 0)`}>
        <Kitchen cam={cam} t={t} />
        {/* fridge body */}
        <g transform={`${at(cam, 1.05)} translate(110 0)`}>
          <rect x={60} y={420} width={420} height={1150} rx={26} fill="#dfe3e6" />
          <rect x={60} y={420} width={420} height={1150} rx={26} fill="url(#steel)" opacity={0.35} />
          {/* interior */}
          <rect x={84} y={444} width={372} height={1100} rx={14} fill="#f6fbff" opacity={open} />
          <rect x={84} y={444} width={372} height={1100} rx={14} fill="url(#glow)" opacity={open * 0.6} />
          {[700, 960, 1220].map((y) => (
            <rect key={y} x={94} y={y} width={352} height={10} rx={4} fill="#cfe1ea" opacity={open} />
          ))}
          <g opacity={open}>
            <image href={staticFile('pjp/cut/milk.png')} x={110} y={480} width={86} height={220} />
            <image href={staticFile('pjp/cut/curd.png')} x={330} y={1100} width={110} height={120} />
            <ellipse cx={200} cy={1210} rx={50} ry={18} fill="#ffd460" />
            {/* the empty paneer box */}
            <g transform="translate(300 950)">
              <rect x={-90} y={-70} width={180} height={70} rx={10} fill="rgba(255,255,255,0.65)" stroke="#9fb3bd" strokeWidth={4} />
              <text x={0} y={-24} fontSize={24} fontFamily="PoppinsXB" fill="#9fb3bd" textAnchor="middle">PANEER</text>
            </g>
          </g>
          {/* door, swinging toward the camera */}
          <g transform={`translate(60 420)`}>
            <path d={`M 0 0 L ${dw} ${-dz} L ${dw} ${1150 + dz} L 0 1150 Z`} fill={dw > 0 ? '#e4e7ea' : '#d5dadd'} stroke="#b9c0c5" strokeWidth={3} />
            {dw > 0 ? <rect x={dw - 40} y={300} width={14} height={240} rx={7} fill="#9aa2a8" /> : (
              <g opacity={0.8}>
                {[300, 600, 900].map((y) => <rect key={y} x={dw + 10} y={y} width={-dw - 20} height={16} fill="#c3ccd2" />)}
              </g>
            )}
          </g>
        </g>
        <g transform={at(cam, 1)}>
          <Character look={PRIYA} pose={priya} />
          <Character look={KID} pose={kid} />
        </g>
        {shock > 0 ? (
          <g transform={at(cam, 1)}>
            <text x={720} y={760} fontSize={120} fontFamily="PoppinsXB" fill="#c0392b" stroke="#fff" strokeWidth={8} paintOrder="stroke" textAnchor="middle" opacity={shock} transform={`rotate(-8 720 760)`}>
              ?!
            </text>
          </g>
        ) : null}
      </g>
    </Svg>
  );
};

// L5 — "Koi baat nahi..." — Priya messages the shop
const Message: SceneFn = ({f, dur, w, g, t}) => {
  const ln = w.lines[5];
  const wa = (wordAt(w, /whatsapp|व्हाट्स/, ln.start) ?? g + dur * 0.6) - g;
  const ph = kf(f, [[wa - 16, 0], [wa, 1]], Easing.out(Easing.cubic));
  const sent = clamp01((f - wa - 10) / 8);
  const fly = clamp01((f - wa - 24) / 14);
  const cam: Cam = {x: kf(f, [[0, 120], [wa, 260]]), y: kf(f, [[0, 60], [wa, -40]]), z: kf(f, [[0, 1.35], [wa, 1.45]])};
  const pm: Pose = pose(idle(f, 2), {
    x: 600, y: 1640, s: 1.5, face: 1, turn: 0.15, smile: 0.7, brow: 0.3,
    head: ph * 10, look: ph * 0.6,
    mouth: mouth(w, g + f, 'mom'),
  });
  const mF = reach(PRIYA, pm, lerpA(660, 700, ph), lerpA(1150, 930, ph));
  const priya: Pose = {...pm, shF: mF.sh, elF: mF.el, shB: -4, elB: 14};
  return (
    <Svg>
      <Kitchen cam={cam} t={t} />
      <g transform={at(cam, 1)}>
        <Character look={PRIYA} pose={priya} phone={ph > 0.2} />
      </g>
      <KitchenCounter cam={cam} y={1190} t={t} />
      {/* phone insert */}
      <g transform={`translate(${kf(ph, [[0, 1250], [1, 790]])} ${420 - fly * 0})`} opacity={ph}>
        <g transform={`rotate(${4 - ph * 4})`}>
          <rect x={-200} y={-20} width={400} height={860} rx={50} fill="rgba(0,0,0,0.35)" filter="url(#blur8)" transform="translate(16 20)" />
          <g transform="translate(0 0)">
            <Phone w={360} title="Pandit Ji Paneer Wale" msgs={[{me: true, text: 'Namaste! 1 kg paneer bhej dijiye 🙏', show: sent}]} />
          </g>
        </g>
      </g>
      {/* the message flies off to the shop */}
      {fly > 0 && fly < 1 ? (
        <g transform={`translate(${kf(fly, [[0, 820], [1, 1300]])} ${kf(fly, [[0, 600], [1, -100]])}) rotate(${-30 + fly * 20}) scale(${1 - fly * 0.4})`}>
          <path d="M -60 0 L 60 -40 L 20 50 L 6 10 Z" fill="#d3f5c4" stroke="#1f6f5c" strokeWidth={4} />
          {[1, 2, 3].map((i) => (
            <line key={i} x1={-70 - i * 30} y1={i * 14} x2={-100 - i * 50} y2={i * 22} stroke="#fff" strokeWidth={5} strokeLinecap="round" opacity={0.7} />
          ))}
        </g>
      ) : null}
    </Svg>
  );
};

// L6 — message arrives, paneer is packed
const Pack: SceneFn = ({f, dur, t}) => {
  const ding = 6;
  const packAt = Math.round(dur * 0.45);
  const P = kf(f, [[packAt, 0], [packAt + 16, 1]]);
  const cam: Cam = {x: kf(f, [[0, -40], [dur, 40]]), y: -40, z: kf(f, [[0, 1.18], [dur, 1.28]])};
  const pp: Pose = pose(idle(f, 1), {
    x: 500, y: 1600, s: 1.55, face: 1, turn: 0.25, smile: 0.85, brow: 0.4,
    head: kf(f, [[0, 0], [ding + 8, 16], [packAt, 16], [packAt + 10, 0]]), look: 0.7, lean: kf(f, [[ding, 0], [ding + 8, 8], [packAt + 16, 4]]),
  });
  const px = kf(P, [[0, -230], [1, 0]]);
  const py = kf(P, [[0, -40], [0.6, -330], [1, -170]]);
  const tap = f > ding + 4 && f < packAt ? reach(PANDIT, pp, 650 + Math.sin(f / 3) * 6, 1220) : {sh: 10, el: 20};
  const guide = f >= packAt - 4 ? reach(PANDIT, pp, 840 + px - 40, 1270 + py + 10) : tap;
  const pj: Pose = {...pp, shF: guide.sh, elF: guide.el, shB: kf(f, [[packAt, -4], [packAt + 10, 30]]), elB: kf(f, [[packAt, 12], [packAt + 10, 50]])};
  const notif = clamp01((f - ding) / 6) * (1 - clamp01((f - packAt) / 6));
  return (
    <Svg>
      <ShopBack cam={cam} t={t} />
      <g transform={at(cam, 1)}>
        <Character look={PANDIT} pose={pj} />
      </g>
      <Counter cam={cam} y={1240} />
      <g transform={at(cam, 0.9)}>
        {/* phone on counter */}
        <g transform="translate(650 1262) scale(1 0.42)">
          <rect x={-70} y={-130} width={140} height={260} rx={22} fill="#141418" />
          <rect x={-60} y={-120} width={120} height={240} rx={14} fill={notif > 0 ? '#bff0d6' : '#2b2f36'} />
        </g>
        {notif > 0 ? (
          <g transform={`translate(560 ${960 - notif * 30}) scale(${0.6 + notif * 0.4})`} opacity={notif}>
            <rect x={-170} y={-50} width={340} height={100} rx={26} fill="#fff" stroke="#1f6f5c" strokeWidth={4} />
            <text x={0} y={-6} fontSize={30} fontFamily="PoppinsXB" fill="#1f6f5c" textAnchor="middle">Naya order</text>
            <text x={0} y={30} fontSize={26} fontFamily="PoppinsXB" fill="#2c3a34" textAnchor="middle">1 kg paneer 🙏</text>
          </g>
        ) : null}
        {/* paneer slides into the bag */}
        <g transform="translate(840 1270)">
          {P < 1 && f >= packAt ? <Paneer x={px} y={py} w={220} tilt={kf(P, [[0, 0], [1, 30]])} /> : null}
          <Bag w={230} />
          <path d="M -115 -264 L 115 -264 L 124 -230 L -124 -230 Z" fill="#8d602f" opacity={P > 0.95 ? 1 : 0} />
        </g>
      </g>
      {P >= 1 ? (
        <g transform={at(cam, 0.9)}>
          {[0, 1, 2, 3].map((i) => {
            const s = clamp01((f - packAt - 16 - i * 3) / 10);
            return <path key={i} transform={`translate(${760 + i * 50} ${980 - (i % 2) * 60}) scale(${0.3 + s * 0.8})`} d="M 0 -26 L 6 -6 L 26 0 L 6 6 L 0 26 L -6 6 L -26 0 L -6 -6 Z" fill="#fff4c4" opacity={Math.sin(s * Math.PI)} />;
          })}
        </g>
      ) : null}
    </Svg>
  );
};

// scooter with rider
const Scooter: React.FC<{x: number; y: number; s: number; f: number; t: number; speed: number}> = ({x, y, s, f, speed}) => {
  const spin = f * speed * 12;
  const wheel = (cx: number) => (
    <g transform={`translate(${cx} 0)`}>
      <circle r={62} fill="#1c1c20" />
      <circle r={40} fill="#9aa3a9" />
      <g transform={`rotate(${spin})`}>
        {[0, 60, 120].map((a) => (
          <rect key={a} x={-38} y={-4} width={76} height={8} fill="#5d646a" transform={`rotate(${a})`} />
        ))}
      </g>
      <circle r={12} fill="#2b2f33" />
    </g>
  );
  const rider = pose({x: -20, y: -30, s: 1, face: 1, turn: 0.5, sit: 1, hipF: 10, hipB: 0, knF: 20, knB: 20, shF: 70, elF: 30, shB: 60, elB: 30, lean: 12, smile: 0.7, bob: Math.sin(f / 3) * 2, blink: blink(f, 9), look: 0.8});
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={66} rx={260} ry={18} fill="rgba(0,0,0,0.35)" filter="url(#blur4)" />
      {wheel(-170)}
      {wheel(170)}
      {/* body */}
      <path d="M -240 -40 C -250 -120 -120 -150 -40 -120 L 60 -110 L 120 -230 L 160 -230 L 140 -100 C 220 -90 250 -30 240 -10 L -230 0 Z" fill="#e8761c" />
      <path d="M -240 -40 C -250 -120 -120 -150 -40 -120 L 60 -110" stroke="#ffb06a" strokeWidth={8} fill="none" />
      <rect x={-130} y={-150} width={200} height={26} rx={12} fill="#2b2b30" />
      <path d="M 120 -230 L 180 -290 L 200 -280" stroke="#2b2f33" strokeWidth={12} strokeLinecap="round" fill="none" />
      <circle cx={232} cy={-90} r={16} fill="#fff6c8" />
      {/* delivery box */}
      <g transform="translate(-200 -150)">
        <rect x={-90} y={-170} width={180} height={170} rx={14} fill="#7a1a10" />
        <rect x={-90} y={-170} width={180} height={30} rx={10} fill="#5c120b" />
        <circle cx={0} cy={-80} r={42} fill="#fff4e0" />
        <text x={0} y={-66} fontSize={40} fontFamily="PlayfairAd" fontWeight={700} fill="#a8360a" textAnchor="middle">PJ</text>
      </g>
      <Character look={RIDER} pose={rider} />
    </g>
  );
};

// L7–L8 — out for delivery across the city
const Ride: SceneFn = ({f, dur, t}) => {
  const speed = kf(f, [[0, 0.2], [14, 1]]);
  const dist = f < 14 ? f * f * 0.6 : 117 + (f - 14) * 17;
  const cam: Cam = {x: 0, y: 300 + Math.sin(f / 4) * 2, z: kf(f, [[0, 1.4], [dur, 1.22]])};
  const scroll = (d: number) => -((dist / d) % 2400);
  return (
    <Svg>
      <defs>
        <linearGradient id="day" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7cc0ea" />
          <stop offset="0.6" stopColor="#cfe8f5" />
          <stop offset="1" stopColor="#fbe7c8" />
        </linearGradient>
      </defs>
      <g transform={at(cam, 8)}>
        <rect x={-600} y={-600} width={2300} height={2400} fill="url(#day)" />
        <circle cx={900} cy={360} r={200} fill="url(#glow)" />
        <circle cx={900} cy={360} r={60} fill="#fffbe8" />
      </g>
      <g transform={at(cam, 4)} filter="url(#blur4)">
        <g transform={`translate(${scroll(4)} 0)`}>
          <Skyline base={1250} c="#9fb7c9" lit={0} seed={11} scale={0.9} count={30} />
        </g>
      </g>
      <g transform={at(cam, 2)} filter="url(#blur2)">
        <g transform={`translate(${scroll(2)} 0)`}>
          <Skyline base={1300} c="#6f8aa3" lit={0} seed={12} scale={1.1} count={26} />
        </g>
      </g>
      <g transform={at(cam, 1.3)}>
        <rect x={-400} y={1290} width={1900} height={120} fill="#e8d3ab" />
        <g transform={`translate(${-((dist / 1.3) % 400)} 0)`}>
          {Array.from({length: 8}, (_, i) => (
            <Palm key={i} x={i * 400 - 200} y={1330} h={360} c="#3d6b3f" sway={Math.sin(t + i) * 6} />
          ))}
        </g>
      </g>
      <g transform={at(cam, 1)}>
        <rect x={-400} y={1400} width={1900} height={700} fill="#4a4d52" />
        <rect x={-400} y={1400} width={1900} height={14} fill="#c8c2b6" />
        <g transform={`translate(${-(dist % 260)} 0)`}>
          {Array.from({length: 9}, (_, i) => (
            <rect key={i} x={i * 260 - 260} y={1660} width={150} height={14} rx={4} fill="#f2f0ea" />
          ))}
        </g>
        <Scooter x={kf(f, [[0, 420], [dur, 600]])} y={1590} s={1.0} f={f} t={t} speed={speed} />
        {/* speed lines */}
        {Array.from({length: 7}, (_, i) => {
          const y = 1200 + i * 60;
          const x = 1200 - ((f * 60 + i * 230) % 1600);
          return <rect key={i} x={x} y={y} width={180} height={5} rx={2} fill="#fff" opacity={0.5 * speed} />;
        })}
      </g>
    </Svg>
  );
};

// L9 — the door: "Paneer aa gaya!"
const Door: SceneFn = ({f, dur, w, g, t}) => {
  const open = kf(f, [[0, 0], [12, 1]], Easing.out(Easing.cubic));
  const cam: Cam = {x: 40, y: 0, z: kf(f, [[0, 1.0], [dur, 1.1]])};
  const dw = 330 * (1 - open * 0.85);
  const kid: Pose = pose(idle(f, 3), f > 8 ? jump(f - 8) : {}, {x: 330, y: 1720, s: 1.45, face: 1, turn: 0.35, smile: 1, brow: 0.9, mouth: mouth(w, g + f, 'kid')});
  const handOff = clamp01((f - 18) / 8);
  const hx = 770, hy = kf(f, [[0, 1150], [18, 1110], [30, 1180]]);
  const pd: Pose = pose(idle(f, 2), {x: 600, y: 1660, s: 1.5, face: 1, turn: 0.4, smile: 0.9, brow: 0.5});
  const rd: Pose = pose(idle(f, 4), {x: 940, y: 1660, s: 1.5, face: -1, turn: 0.4, smile: 0.8});
  const pdF = f > 8 ? reach(PRIYA, pd, hx - 10, hy) : {sh: 10, el: 20};
  const rdF = f < 30 ? reach(RIDER, rd, hx + 10, hy) : {sh: 10, el: 20};
  const priya: Pose = {...pd, shF: pdF.sh, elF: pdF.el};
  const rider: Pose = {...rd, shF: rdF.sh, elF: rdF.el, shB: kf(f, [[30, 0], [38, 150]]) + Math.sin(f / 3) * 10 * clamp01((f - 38) / 5), elB: 30};
  return (
    <Svg>
      <Room cam={cam} wall="#efe4d4" wall2="#e6d8c4" floor="#b99a7c" floorY={1520}>
        {/* frame */}
        <rect x={720} y={340} width={390} height={1180} fill="#8a5a38" />
        <rect x={740} y={360} width={350} height={1160} fill="#f7f0e4" />
        {/* corridor glimpse through the open door */}
        <rect x={740} y={360} width={350} height={1160} fill="#e9dcc8" opacity={open} />
        <rect x={740} y={360} width={dw} height={1160} fill="#a8683e" />
        <rect x={740 + dw - 40} y={940} width={14} height={70} rx={7} fill="#e2c37a" opacity={1 - open} />
        {/* framed picture and lamp */}
        <rect x={120} y={420} width={260} height={200} rx={6} fill="#c7a77d" />
        <rect x={136} y={436} width={228} height={168} fill="#f3c873" />
        <circle cx={250} cy={520} r={44} fill="#e58b3a" />
      </Room>
      <g transform={at(cam, 1)}>
        <Character look={RIDER} pose={rider} hold={handOff < 1 ? {node: <Bag w={150} />, w: 150, h: 170, dy: 160} : null} />
        <Character look={PRIYA} pose={priya} hold={handOff >= 1 ? {node: <Bag w={150} />, w: 150, h: 170, dy: 160} : null} />
        <Character look={KID} pose={kid} />
      </g>
      <g transform={at(cam, 1)} style={{mixBlendMode: 'screen'}}>
        {Array.from({length: 14}, (_, i) => {
          const s = clamp01((f - 10 - (i % 5) * 2) / 18);
          const a = (i / 14) * Math.PI * 2;
          return <rect key={i} x={640 + Math.cos(a) * s * 300} y={900 + Math.sin(a) * s * 260 + s * s * 120} width={16} height={10} rx={3} fill={['#f2b84b', '#e8761c', '#7fd3b0', '#fff'][i % 4]} opacity={1 - s} transform={`rotate(${i * 40 + f * 8} ${640 + Math.cos(a) * s * 300} ${900 + Math.sin(a) * s * 260})`} />;
        })}
      </g>
    </Svg>
  );
};

// L10 — dinner: soft, fresh, home-style
const Dinner: SceneFn = ({f, dur, w, g, t}) => {
  const cam: Cam = {x: kf(f, [[0, -20], [dur, 10]]), y: kf(f, [[0, 120], [dur, 220]]), z: kf(f, [[0, 1.25], [dur, 1.45]])};
  const bite = kf(f, [[10, 0], [22, 1], [40, 1], [50, 0.6]]);
  const kb: Pose = pose(idle(f, 3), {x: 330, y: 1470, s: 1.45, face: 1, turn: 0.45, sit: 1, smile: 0.9, blink: bite > 0.8 ? 1 : blink(f, 3), mouth: bite > 0.3 && bite < 0.9 ? 0.4 : 0, brow: 0.6, head: -bite * 6});
  const kr = reach(KID, kb, lerpA(470, 372, bite), lerpA(1250, 1090, bite));
  const kid: Pose = {...kb, shF: kr.sh, elF: kr.el};
  const pv: Pose = pose(idle(f, 2), {x: 790, y: 1450, s: 1.5, face: -1, turn: 0.35, sit: 1, smile: 0.85, look: 0.5, head: 6});
  const pr = reach(PRIYA, pv, 640, 1250);
  const priya: Pose = {...pv, shF: pr.sh, elF: pr.el};
  return (
    <Svg>
      <Room cam={cam} wall="#f2dcc0" wall2="#e9cfae" floor="#8b5e3c" floorY={1460}>
        <circle cx={540} cy={420} r={380} fill="url(#glow)" opacity={0.7} />
        <path d="M 540 0 L 540 300" stroke="#3a2a20" strokeWidth={4} />
        <path d="M 460 300 L 620 300 L 580 380 L 500 380 Z" fill="#e8761c" />
        <ellipse cx={540} cy={384} rx={44} ry={12} fill="#fff6c8" />
        {/* window to the evening city */}
        <rect x={-80} y={420} width={300} height={500} rx={6} fill="#3a4f7a" />
        <g opacity={0.9}>
          <Skyline base={920} c="#24345a" lit={0.5} seed={31} scale={0.4} count={8} />
        </g>
      </Room>
      <g transform={at(cam, 1)}>
        <Character look={KID} pose={kid} hold={bite > 0.5 ? {node: <rect x={-16} y={-34} width={32} height={30} rx={6} fill="#f0c98a" />, w: 32, h: 34, dy: 10} : null} />
        <Character look={PRIYA} pose={priya} />
      </g>
      <g transform={at(cam, 0.9)}>
        <rect x={-300} y={1250} width={1700} height={900} fill="#7a1a10" />
        <rect x={-300} y={1250} width={1700} height={18} fill="#a8360a" />
        <path d="M -300 1250 L 1400 1250 L 1400 1290 L -300 1290 Z" fill="#E9C46A" opacity={0.4} />
        <Plate x={540} y={1300} w={540} />
        <Tikka x={530} y={1262} s={1.15} rot={-6} />
        <Tikka x={560} y={1312} s={1.15} rot={4} />
        <ellipse cx={360} cy={1300} rx={70} ry={20} fill="#e9e3d8" />
        <ellipse cx={720} cy={1300} rx={70} ry={20} fill="#e9e3d8" />
        <circle cx={760} cy={1296} r={18} fill="#2f8a3a" />
      </g>
    </Svg>
  );
};

// ================================================================ FILM
interface Shot {from: number; Comp: SceneFn; steam?: (f: number) => [number, number, number][]}

export const Toon: React.FC<ToonProps> = ({words, captions, audio, slug}) => {
  const frame = useCurrentFrame();
  const [h] = useState(() => delayRender('toon images'));
  useEffect(() => {
    const srcs = ['pjp/cut/paneer.png', 'pjp/cut/milk.png', 'pjp/cut/curd.png', 'pjp/cut/butter.png'];
    Promise.all(srcs.map((s) => new Promise((r) => {
      const im = new Image();
      im.onload = im.onerror = () => r(null);
      im.src = staticFile(s);
    }))).then(() => continueRender(h));
  }, [h]);
  if (!words) return null;
  const L = (i: number) => Math.round(words.lines[i].start * 30);
  const total = Math.ceil(words.duration * 30);
  const shots: Shot[] = [
    {from: 0, Comp: Dawn},
    {from: L(1), Comp: Shop, steam: () => [[560, 1000, 0.9]]},
    {from: L(2), Comp: Home},
    {from: L(4), Comp: Fridge},
    {from: L(5), Comp: Message},
    {from: L(6), Comp: Pack},
    {from: L(7), Comp: Ride},
    {from: L(9) - 6, Comp: Door},
    {from: L(10), Comp: Dinner, steam: () => [[540, 1150, 0.7]]},
  ];
  const endAt = L(11);
  const t = frame / 30;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {shots.map((s, i) => {
        const to = i + 1 < shots.length ? shots[i + 1].from : endAt;
        const dur = to - s.from;
        return (
          <Sequence key={i} from={s.from} durationInFrames={dur + XF} layout="none">
            <Fade dur={dur}>
              <SceneHost Comp={s.Comp} from={s.from} dur={dur} w={words} />
              {s.steam ? <Steam sources={s.steam(frame - s.from)} /> : null}
            </Fade>
          </Sequence>
        );
      })}
      <Sequence from={endAt} layout="none">
        <Fade dur={total - endAt}>
          <EndCard
            name={['Pandit Ji', 'Paneer Wale']}
            tagline="Taazgi ka bharosa"
            phone="+971 52 467 6306"
            site="panditjipaneerwale.me"
            arabic={['بانديت جي بانير والي', 'اطلب عبر واتساب · توصيل مجاني في أبوظبي']}
            items={[
              {src: 'pjp/cut/milk.png', w: 170, x: 250, y: 1720, delay: 16, tilt: 4},
              {src: 'pjp/cut/paneer.png', w: 420, x: 560, y: 1700, delay: 22, tilt: 5},
              {src: 'pjp/cut/butter.png', w: 200, x: 860, y: 1710, delay: 28, tilt: -4},
            ]}
            dur={total - endAt}
          />
        </Fade>
      </Sequence>
      <Grade />
      {captions ? <ToonCaptions words={words} hideFrom={endAt} /> : null}
      {audio ? <Sound words={words} slug={slug} endAt={endAt} cuts={shots.map((s) => s.from)} t={t} /> : null}
    </AbsoluteFill>
  );
};

const SceneHost: React.FC<{Comp: SceneFn; from: number; dur: number; w: ToonWords}> = ({Comp, from, dur, w}) => {
  const f = useCurrentFrame();
  return <Comp f={f} g={from} dur={dur} w={w} t={(from + f) / 30} />;
};

const ToonCaptions: React.FC<{words: ToonWords; hideFrom: number}> = ({words, hideFrom}) => (
  <div style={{position: 'absolute', inset: 0, transform: 'translateY(330px)'}}>
    <Captions words={words.words} hideFrom={hideFrom} />
  </div>
);

const Sound: React.FC<{words: ToonWords; slug: string; endAt: number; cuts: number[]; t: number}> = ({words, slug, endAt, cuts}) => {
  const L = (i: number) => Math.round(words.lines[i].start * 30);
  const fx: [number, string, number][] = [
    ...cuts.slice(1).map((c) => [c - 4, 'sfx/whoosh.wav', 0.18] as [number, string, number]),
    [L(4) + Math.round((words.lines[4].end - words.lines[4].start) * 30 * 0.6), 'sfx/thud.wav', 0.5],
    [L(5) + Math.round((words.lines[5].end - words.lines[5].start) * 30 * 0.8), 'sfx/pop.wav', 0.5],
    [L(6) + 6, 'sfx/ding.wav', 0.45],
    [L(7) + 2, 'sfx/horn.wav', 0.25],
    [L(9) - 12, 'sfx/bell.wav', 0.45],
    [L(9) + 6, 'sfx/cheer.wav', 0.25],
    [endAt + 20, 'sfx/sparkle.wav', 0.35],
  ];
  return (
    <>
      <Audio src={staticFile(`toons/${slug}/vo.wav`)} />
      <Audio
        src={staticFile('music/masala.wav')}
        volume={(f) => {
          const t = f / 30;
          const speaking = words.lines.some((l) => t >= l.start - 0.1 && t <= l.end + 0.15);
          return (speaking ? 0.11 : 0.24) * interpolate(f, [0, 20], [0, 1], {extrapolateRight: 'clamp'});
        }}
      />
      {fx.map(([at, src, v], i) => (
        <Sequence key={i} from={Math.max(0, at)} durationInFrames={90} layout="none">
          <Audio src={staticFile(src)} volume={v} />
        </Sequence>
      ))}
    </>
  );
};

export {noise};
