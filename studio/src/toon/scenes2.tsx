import React from 'react';
import {Easing, random, staticFile} from 'remotion';
import {Character, reach} from './rig';
import type {Pose} from './rig';
import {KID, PANDIT, PRIYA, blink, clamp01, idle, jump, kf, mouth, pose, walk} from './anim';
import {Counter, Kitchen, KitchenCounter, Room, ShopBack, Svg, lerpA, wordAt} from './scenes';
import type {SceneFn} from './scenes';
import {Plate, at} from './sets';
import type {Cam} from './sets';

// Scenes for the product films (milk, khoa, butter). Real product photos are the
// client's own cut-outs; food and props are drawn.

// ------------------------------------------------------------------ drawn props
export const Glass: React.FC<{s?: number; level?: number}> = ({s = 1, level = 0.85}) => (
  <g transform={`scale(${s})`}>
    <path d="M -34 -120 L 34 -120 L 28 0 L -28 0 Z" fill="rgba(235,245,250,0.55)" stroke="rgba(160,180,190,0.8)" strokeWidth={3} />
    <path d={`M ${-34 + 6 * (1 - level)} ${-120 * level} L ${34 - 6 * (1 - level)} ${-120 * level} L 27 -3 L -27 -3 Z`} fill="#fbf8f1" />
    <ellipse cx={0} cy={-120 * level} rx={33 - 6 * (1 - level)} ry={6} fill="#fffdf8" />
    <path d="M -24 -110 L -20 -10" stroke="#fff" strokeWidth={5} opacity={0.6} strokeLinecap="round" />
  </g>
);
export const ChaiCup: React.FC = () => (
  <g>
    <ellipse cx={0} cy={6} rx={92} ry={18} fill="#e9e2d6" />
    <path d="M -60 -70 L 60 -70 L 46 0 L -46 0 Z" fill="#f6f1ea" stroke="#d9cfc2" strokeWidth={3} />
    <ellipse cx={0} cy={-70} rx={60} ry={13} fill="#b5733f" />
    <path d="M 58 -56 C 92 -56 92 -18 50 -18" stroke="#f6f1ea" strokeWidth={10} fill="none" />
  </g>
);
export const CoffeeCup: React.FC = () => (
  <g>
    <path d="M -55 -100 L 55 -100 L 48 0 L -48 0 Z" fill="#2f5e57" />
    <ellipse cx={0} cy={-100} rx={55} ry={12} fill="#6b3d22" />
    <ellipse cx={0} cy={-100} rx={30} ry={6} fill="#d8b48a" />
    <path d="M 52 -80 C 90 -80 90 -30 48 -30" stroke="#2f5e57" strokeWidth={11} fill="none" />
  </g>
);
export const KheerBowl: React.FC = () => (
  <g>
    <path d="M -90 -40 Q 0 70 90 -40 Z" fill="#c9a45c" />
    <ellipse cx={0} cy={-40} rx={90} ry={20} fill="#fbf1dc" />
    {[-40, -10, 20, 45].map((x, i) => (
      <circle key={i} cx={x} cy={-44 + (i % 2) * 6} r={5} fill={i % 2 ? '#7fb24a' : '#c96a3a'} />
    ))}
  </g>
);
export const JamunBowl: React.FC<{n?: number}> = ({n = 4}) => (
  <g>
    <path d="M -110 -30 Q 0 80 110 -30 Z" fill="#e8e1d6" />
    <ellipse cx={0} cy={-30} rx={110} ry={24} fill="#d79a52" opacity={0.85} />
    {Array.from({length: n}, (_, i) => {
      const x = -60 + i * 40;
      return (
        <g key={i}>
          <circle cx={x} cy={-44 - (i % 2) * 8} r={26} fill="#6e2c14" />
          <circle cx={x - 8} cy={-54 - (i % 2) * 8} r={7} fill="#fff" opacity={0.35} />
        </g>
      );
    })}
  </g>
);
export const Barfi: React.FC = () => (
  <g>
    {[0, 1, 2].map((i) => (
      <g key={i} transform={`translate(${-60 + i * 60} ${-(i % 2) * 20})`}>
        <path d="M 0 -30 L 30 0 L 0 30 L -30 0 Z" fill="#f2e6cf" stroke="#d8c6a2" strokeWidth={2} />
        <path d="M 0 -30 L 30 0 L 0 -6 L -30 0 Z" fill="#d9dde0" opacity={0.7} />
      </g>
    ))}
  </g>
);
export const Peda: React.FC = () => (
  <g>
    {[0, 1, 2].map((i) => (
      <g key={i} transform={`translate(${-56 + i * 56} ${-(i % 2) * 16})`}>
        <ellipse cx={0} cy={0} rx={26} ry={14} fill="#e8c48a" />
        <ellipse cx={0} cy={-4} rx={22} ry={9} fill="#f1d5a2" />
        <circle cx={0} cy={-5} r={4} fill="#b8862f" />
      </g>
    ))}
  </g>
);
export const Paratha: React.FC<{r?: number; butter?: number}> = ({r = 120, butter = -1}) => (
  <g>
    <ellipse cx={0} cy={0} rx={r} ry={r * 0.34} fill="#e2a650" />
    <ellipse cx={0} cy={-3} rx={r * 0.95} ry={r * 0.31} fill="#edbb66" />
    {Array.from({length: 14}, (_, i) => (
      <ellipse key={i} cx={(random(`px${i}`) - 0.5) * r * 1.5} cy={(random(`py${i}`) - 0.5) * r * 0.45} rx={6 + random(`pr${i}`) * 9} ry={3 + random(`pr${i}`) * 3} fill="#9a5a1e" opacity={0.6} />
    ))}
    {butter >= 0 ? (
      <g>
        <ellipse cx={8} cy={-6} rx={14 + butter * 60} ry={4 + butter * 18} fill="#fff6cf" opacity={0.55 * butter} />
        <path d={`M ${-30 + butter * 6} ${-14} Q ${-26} ${-46 + butter * 30} 0 ${-50 + butter * 34} Q ${28} ${-46 + butter * 30} ${30 - butter * 6} ${-14} Z`} fill="#fffaf0" opacity={1 - butter * 0.75} />
        <ellipse cx={-8} cy={-40 + butter * 28} rx={8} ry={4} fill="#fff" opacity={0.8 * (1 - butter)} />
      </g>
    ) : null}
  </g>
);
export const Toast: React.FC = () => (
  <g>
    <path d="M -70 50 L -70 -40 C -90 -80 -50 -100 0 -96 C 50 -100 90 -80 70 -40 L 70 50 Z" fill="#c9853e" />
    <path d="M -58 42 L -58 -36 C -74 -68 -42 -84 0 -82 C 42 -84 74 -68 58 -36 L 58 42 Z" fill="#f2d39a" />
    <path d="M -36 -10 Q 0 -30 36 -10 Q 0 6 -36 -10 Z" fill="#fff8de" />
  </g>
);
export const DalBowl: React.FC = () => (
  <g>
    <path d="M -100 -30 Q 0 80 100 -30 Z" fill="#7d4a2a" />
    <ellipse cx={0} cy={-30} rx={100} ry={22} fill="#e5a72c" />
    {[-50, -20, 15, 45].map((x, i) => (
      <circle key={i} cx={x} cy={-32 + (i % 2) * 6} r={4} fill="#7a2f12" />
    ))}
    <path d="M -20 -36 l 10 -6 l 10 6" stroke="#2f7a2a" strokeWidth={4} fill="none" />
  </g>
);
export const Diya: React.FC<{t: number; seed: number}> = ({t, seed}) => {
  const fl = 1 + Math.sin(t * 14 + seed) * 0.12 + Math.sin(t * 23 + seed * 2) * 0.06;
  return (
    <g>
      <circle cx={0} cy={-34} r={46} fill="url(#glow)" opacity={0.8} />
      <path d="M -30 -8 Q 0 24 30 -8 Z" fill="#b5532a" />
      <ellipse cx={0} cy={-8} rx={30} ry={7} fill="#8a3a1c" />
      <path d={`M 0 ${-8} C -8 ${-20} -4 ${-34 * fl} 0 ${-40 * fl} C 4 ${-34 * fl} 8 ${-20} 0 -8 Z`} fill="#ffcf4a" />
      <path d={`M 0 ${-10} C -3 ${-18} -2 ${-26 * fl} 0 ${-30 * fl} C 2 ${-26 * fl} 3 ${-18} 0 -10 Z`} fill="#fff6c8" />
    </g>
  );
};
export const Garland: React.FC<{x0: number; x1: number; y: number; sag: number}> = ({x0, x1, y, sag}) => {
  const n = Math.round((x1 - x0) / 26);
  return (
    <g>
      {Array.from({length: n + 1}, (_, i) => {
        const u = i / n;
        const x = x0 + (x1 - x0) * u;
        const yy = y + sag * 4 * u * (1 - u);
        return <circle key={i} cx={x} cy={yy} r={15} fill={i % 3 === 1 ? '#f6c232' : '#f08a1c'} stroke="#c9641a" strokeWidth={2} />;
      })}
      {[0.25, 0.5, 0.75].map((u, i) => (
        <g key={i}>
          {[1, 2, 3].map((j) => (
            <circle key={j} cx={x0 + (x1 - x0) * u} cy={y + sag * 4 * u * (1 - u) + j * 26} r={13} fill={j % 2 ? '#f6c232' : '#f08a1c'} />
          ))}
        </g>
      ))}
    </g>
  );
};
const Stove: React.FC<{x: number; y: number; t: number}> = ({x, y, t}) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={-170} y={-14} width={340} height={22} rx={6} fill="#2a2c30" />
    {[-1, 1].map((sd) => (
      <g key={sd}>
        {Array.from({length: 9}, (_, i) => {
          const a = (i / 9) * Math.PI;
          const h = 12 + Math.sin(t * 20 + i * 1.7) * 3;
          return <path key={i} d={`M ${sd * 0 + Math.cos(a) * 60 - 6} -14 L ${Math.cos(a) * 60} ${-14 - h} L ${Math.cos(a) * 60 + 6} -14 Z`} fill="#5aa8ff" opacity={0.75} />;
        })}
      </g>
    ))}
  </g>
);
const Tawa: React.FC = () => (
  <g>
    <ellipse cx={0} cy={0} rx={150} ry={42} fill="#1d1d20" />
    <ellipse cx={0} cy={-4} rx={140} ry={36} fill="#34363b" />
    <rect x={140} y={-10} width={120} height={14} rx={7} fill="#5b3a22" />
  </g>
);
const Kadhai: React.FC<{t: number}> = ({t}) => (
  <g>
    <path d="M -160 -40 Q 0 90 160 -40 Z" fill="#2a2b2f" />
    <ellipse cx={0} cy={-40} rx={160} ry={32} fill="#3d3f44" />
    <ellipse cx={0} cy={-36} rx={120} ry={20} fill="#f0dcb0" />
    {Array.from({length: 18}, (_, i) => (
      <circle key={i} cx={(random(`k${i}`) - 0.5) * 210 + Math.sin(t * 3 + i) * 4} cy={-38 + (random(`kk${i}`) - 0.5) * 26} r={5 + random(`kr${i}`) * 6} fill={i % 3 ? '#e6c88e' : '#f7e6c0'} />
    ))}
    <path d="M -168 -44 q -30 -6 -40 10 M 168 -44 q 30 -6 40 10" stroke="#2a2b2f" strokeWidth={10} fill="none" strokeLinecap="round" />
  </g>
);
const ChaiPot: React.FC = () => (
  <g>
    <path d="M -100 -120 L -92 0 Q 0 20 92 0 L 100 -120 Z" fill="url(#steel)" />
    <ellipse cx={0} cy={-120} rx={100} ry={22} fill="#e9edf0" />
    <ellipse cx={0} cy={-117} rx={90} ry={17} fill="#b5733f" />
    <rect x={96} y={-112} width={110} height={14} rx={7} fill="#3a2a20" />
  </g>
);
const Sparkles: React.FC<{f: number; x: number; y: number; n?: number}> = ({f, x, y, n = 4}) => (
  <g style={{mixBlendMode: 'screen'}}>
    {Array.from({length: n}, (_, i) => {
      const s = clamp01(((f + i * 9) % 40) / 26);
      const px = x + (random(`sx${i}`) - 0.5) * 260;
      const py = y + (random(`sy${i}`) - 0.5) * 200;
      return <path key={i} transform={`translate(${px} ${py}) scale(${0.3 + s * 0.9})`} d="M 0 -26 L 6 -6 L 26 0 L 6 6 L 0 26 L -6 6 L -26 0 L -6 -6 Z" fill="#fff8e0" opacity={Math.sin(s * Math.PI)} />;
    })}
  </g>
);

const FestiveDeco: React.FC<{cam: Cam; t: number}> = ({cam, t}) => (
  <g transform={at(cam, 1.5)}>
    <Garland x0={-80} x1={560} y={150} sag={90} />
    <Garland x0={520} x1={1160} y={150} sag={90} />
    {[120, 980].map((x, i) => (
      <g key={i} transform={`translate(${x} 1508)`}>
        <Diya t={t} seed={i * 3} />
      </g>
    ))}
  </g>
);

// ------------------------------------------------------------------ STOVE
// o.kind: 'chai' | 'tawa' | 'kadhai'; o.festive; o.bottleAt (0..1 of the shot): Priya
// picks up the nearly empty milk bottle; o.kid: kid waits with an empty glass
export const StoveScene: SceneFn = ({f, dur, w, g, t, o}) => {
  const kind: string = o.kind ?? 'chai';
  const potX = 380;
  const cam: Cam = {x: kf(f, [[0, -60], [dur, -20]]), y: kf(f, [[0, 40], [dur, 0]]), z: kf(f, [[0, 1.32], [dur, 1.22]])};
  const bAt = o.bottleAt !== undefined ? Math.round(dur * o.bottleAt) : 1e9;
  const B = clamp01((f - bAt) / 10);
  const flipAt = Math.round(dur * 0.45);
  const flip = kind === 'tawa' ? clamp01((f - flipAt) / 14) : 0;
  const base: Pose = pose(idle(f, 2), {
    x: 690, y: 1640, s: 1.5, face: -1, turn: lerpA(0.5, 0.15, B), head: lerpA(12, 0, B), look: lerpA(0.7, 0.1, B),
    smile: lerpA(0.6, -0.4, B), brow: lerpA(0.2, 0.8, B), mouth: mouth(w, g + f, 'mom'),
  });
  const stir: [number, number] = [potX + 50 * Math.sin(f / 5), 1080 + 10 * Math.cos(f / 5)];
  const flipT: [number, number] = [potX + 40, 1110 - Math.sin(flip * Math.PI) * 120];
  const hold: [number, number] = [600, 930 + Math.sin(f / 2.2) * 10 * B];
  const tgt = B > 0 ? hold : kind === 'tawa' ? flipT : stir;
  const fr = reach(PRIYA, base, tgt[0], tgt[1]);
  const priya: Pose = {...base, shF: fr.sh, elF: fr.el, shB: 10, elB: 30};
  const kidP: Pose = pose(idle(f, 3), {x: 850, y: 1720, s: 1.4, face: -1, turn: 0.4, smile: 0.5, brow: 0.4, mouth: mouth(w, g + f, 'kid')});
  const kr = reach(KID, kidP, 770, 1250 + Math.sin(f / 6) * 8);
  return (
    <Svg>
      <Kitchen cam={cam} t={t} />
      {o.festive ? <FestiveDeco cam={cam} t={t} /> : null}
      <g transform={at(cam, 1)}>
        <Character look={PRIYA} pose={priya} ladle={B === 0 && kind !== 'tawa'} hold={B > 0 ? {src: 'pjp/cut/milk.png', w: 62, h: 160, dy: 120, rot: Math.sin(f / 2.2) * 12} : null} />
      </g>
      <KitchenCounter cam={cam} y={1190} t={t} />
      <g transform={at(cam, 0.9)}>
        <Stove x={potX} y={1192} t={t} />
        <g transform={`translate(${potX} 1180)`}>
          {kind === 'chai' ? <ChaiPot /> : kind === 'kadhai' ? <Kadhai t={t} /> : (
            <g>
              <Tawa />
              <g transform={`translate(0 ${-12 - Math.sin(flip * Math.PI) * 130}) scale(1 ${Math.cos(flip * Math.PI) || 0.02})`}>
                <Paratha r={118} />
              </g>
            </g>
          )}
        </g>
      </g>
      {o.kid ? (
        <g transform={at(cam, 0.95)}>
          <Character look={KID} pose={{...kidP, shF: kr.sh, elF: kr.el}} hold={{node: <Glass s={0.55} level={0.05} />, w: 40, h: 70, dy: 66}} />
        </g>
      ) : null}
    </Svg>
  );
};

// ------------------------------------------------------------------ SHOP SHOW
// Pandit Ji presents a product (o.src, o.w, o.h); o.src2 sits on the counter
export const ShopShow: SceneFn = ({f, dur, t, o}) => {
  const up = kf(f, [[4, 0], [20, 1]], Easing.out(Easing.back(1.4)));
  const cam: Cam = {x: kf(f, [[0, 40], [dur, 0]]), y: kf(f, [[0, -20], [dur, -90]]), z: kf(f, [[0, 1.12], [dur, 1.3]])};
  const base: Pose = pose(idle(f, 1), {x: 560, y: 1600, s: 1.55, face: 1, turn: kf(f, [[0, 0.5], [20, 0.15]]), smile: 0.95, brow: 0.6, head: -2, look: 0.1});
  const fr = reach(PANDIT, base, lerpA(700, 720, up), lerpA(1230, 960, up) + Math.sin(f / 10) * 6);
  const pj: Pose = {...base, shF: fr.sh, elF: fr.el, shB: kf(f, [[10, 0], [24, 40]]), elB: kf(f, [[10, 10], [24, 90]])};
  return (
    <Svg>
      <ShopBack cam={cam} t={t} />
      <g transform={at(cam, 1)}>
        <Character look={PANDIT} pose={pj} hold={{src: o.src, w: o.w, h: o.h, dy: o.dy ?? 40, dx: 10, rot: Math.sin(f / 12) * 3}} />
      </g>
      <Counter cam={cam} y={1240} />
      {o.src2 ? (
        <g transform={at(cam, 0.9)}>
          <image href={staticFile(o.src2)} x={820 - o.w2 / 2} y={1250 - o.h2} width={o.w2} height={o.h2} style={{filter: 'drop-shadow(0 8px 8px rgba(0,0,0,0.3))'}} />
        </g>
      ) : null}
      <g transform={at(cam, 1)}>{up > 0.9 ? <Sparkles f={f} x={760} y={860} /> : null}</g>
    </Svg>
  );
};

// ------------------------------------------------------------------ WALK IN
// Priya walks into the shop; Pandit Ji greets her with a namaste
export const WalkIn: SceneFn = ({f, dur, t}) => {
  const arrive = Math.round(dur * 0.62);
  const px = kf(f, [[0, -200], [arrive, 330]], (x) => x);
  const walking = f < arrive;
  const cam: Cam = {x: kf(f, [[0, -40], [dur, 30]]), y: -60, z: 1.1};
  const pb: Pose = pose(idle(f, 1), {x: 640, y: 1600, s: 1.55, face: -1, turn: 0.3, smile: 0.95, brow: 0.5, head: kf(f, [[arrive - 10, 0], [arrive, 8], [arrive + 14, 0]])});
  const nm = clamp01((f - arrive + 14) / 8) * (1 - clamp01((f - arrive - 26) / 8));
  const fF = reach(PANDIT, pb, 640 - 26, 930);
  const fB = reach(PANDIT, pb, 640 - 30, 935, false);
  const pj: Pose = {...pb, shF: lerpA(8, fF.sh, nm), elF: lerpA(10, fF.el, nm), shB: lerpA(-6, fB.sh, nm), elB: lerpA(10, fB.el, nm)};
  const priya: Pose = pose(idle(f, 2), walking ? walk(f / 22) : {}, {x: px, y: 1840, s: 1.5, face: 1, turn: 0.4, smile: 0.85, brow: 0.4});
  return (
    <Svg>
      <ShopBack cam={cam} t={t} />
      <g transform={at(cam, 1)}>
        <Character look={PANDIT} pose={pj} />
      </g>
      <Counter cam={cam} y={1240} />
      <g transform={at(cam, 0.85)}>
        <Character look={PRIYA} pose={priya} />
      </g>
    </Svg>
  );
};

// ------------------------------------------------------------------ HERO
// product hero: real photo floating on a glowing backdrop, labels pop in
export const Hero: SceneFn = ({f, dur, t, o}) => {
  const p = kf(f, [[0, 0], [18, 1]], Easing.out(Easing.back(1.3)));
  const fl = Math.sin(f / 14) * 12;
  const labels: string[] = o.labels ?? [];
  return (
    <Svg>
      <defs>
        <radialGradient id="herobg" cx="0.5" cy="0.42" r="0.75">
          <stop offset="0" stopColor={o.c1 ?? '#fff6e6'} />
          <stop offset="0.55" stopColor={o.c2 ?? '#f6c98a'} />
          <stop offset="1" stopColor={o.c3 ?? '#c4632a'} />
        </radialGradient>
      </defs>
      <rect width={1080} height={1920} fill="url(#herobg)" />
      <g transform={`translate(540 760) rotate(${t * 6})`} style={{mixBlendMode: 'screen'}} opacity={0.35}>
        {Array.from({length: 12}, (_, i) => (
          <path key={i} transform={`rotate(${i * 30})`} d="M -26 0 L 26 0 L 90 1100 L -90 1100 Z" fill="#fff" opacity={0.35} />
        ))}
      </g>
      <circle cx={540} cy={760} r={420} fill="url(#glow)" opacity={0.9} />
      {Array.from({length: 22}, (_, i) => {
        const y = 1500 - ((t * (30 + random(`hy${i}`) * 50) + random(`ho${i}`) * 1400) % 1400);
        return <circle key={i} cx={random(`hx${i}`) * 1080} cy={y} r={2 + random(`hr${i}`) * 4} fill="#fff" opacity={0.5} />;
      })}
      <ellipse cx={540} cy={1180} rx={o.w * 0.5} ry={34} fill="rgba(80,30,0,0.28)" filter="url(#blur8)" />
      <g transform={`translate(540 ${1150 + fl * 0.4}) scale(${0.6 + 0.4 * p}) rotate(${Math.sin(f / 20) * 3})`} opacity={Math.min(1, p * 1.5)}>
        <image href={staticFile(o.src)} x={-o.w / 2} y={-o.h + fl} width={o.w} height={o.h} style={{filter: 'drop-shadow(0 20px 24px rgba(60,20,0,0.35))'}} />
      </g>
      {labels.map((l, i) => {
        const a = kf(f, [[10 + i * 10, 0], [22 + i * 10, 1]], Easing.out(Easing.back(1.6)));
        const wpx = l.length * 30 + 90;
        return (
          <g key={i} transform={`translate(540 ${1300 + i * 110}) scale(${a})`} opacity={a}>
            <rect x={-wpx / 2} y={-46} width={wpx} height={88} rx={44} fill={i === 0 ? '#7a1a10' : '#fff'} />
            <text x={0} y={14} fontSize={46} fontFamily="PoppinsXB" fill={i === 0 ? '#FFE7C2' : '#7a1a10'} textAnchor="middle">{l}</text>
          </g>
        );
      })}
      <image href={staticFile('pjp/rrc-badge.png')} x={40} y={60} width={170} height={170} opacity={0.95} />
    </Svg>
  );
};

// ------------------------------------------------------------------ TABLE KID
// the kid at the table says a line; o.item: 'glass' | 'jamun' | 'paratha'
export const TableKid: SceneFn = ({f, dur, w, g, t, o}) => {
  const item: string = o.item ?? 'glass';
  const cam: Cam = {x: kf(f, [[0, 0], [dur, 10]]), y: kf(f, [[0, 60], [dur, 90]]), z: kf(f, [[0, 1.2], [dur, 1.3]])};
  const talking = mouth(w, g + f, 'kid');
  const lift = item === 'glass' ? kf(f, [[0, 1], [10, 1]]) : kf(f, [[Math.round(dur * 0.55), 0], [Math.round(dur * 0.55) + 10, 1]]);
  const melt = o.plain ? -1 : clamp01(f / (dur * 0.7));
  const kb: Pose = pose(idle(f, 3), {x: 400, y: 1470, s: 1.45, face: 1, turn: 0.4, sit: 1, smile: 1, brow: 0.8, mouth: talking, blink: blink(f, 3), head: -4});
  const target: [number, number] = item === 'glass' ? [500, 1160] : [lerpA(560, 450, lift), lerpA(1250, 1100, lift)];
  const kr = reach(KID, kb, target[0], target[1]);
  const kid: Pose = {...kb, shF: kr.sh, elF: kr.el, shB: item === 'glass' ? 120 + Math.sin(f / 4) * 10 : 10, elB: 20};
  const pv: Pose = pose(idle(f, 2), {x: 820, y: 1450, s: 1.5, face: -1, turn: 0.35, sit: 1, smile: 0.9, look: 0.5, head: 6, shF: 20, elF: 50});
  const held =
    item === 'glass' ? {node: <Glass s={0.6} level={0.55} />, w: 40, h: 70, dy: 70} : item === 'jamun' && lift > 0.5 ? {node: <g><circle r={16} fill="#6e2c14" /><circle cx={-5} cy={-5} r={4} fill="#fff" opacity={0.4} /></g>, w: 30, h: 30, dy: 26} : null;
  return (
    <Svg>
      <Room cam={cam} wall="#f2dcc0" wall2="#e9cfae" floor="#8b5e3c" floorY={1460}>
        <circle cx={540} cy={420} r={380} fill="url(#glow)" opacity={0.6} />
        <rect x={-80} y={420} width={300} height={500} rx={6} fill="#cfe9f4" />
      </Room>
      <g transform={at(cam, 1)}>
        <Character look={PRIYA} pose={pv} />
        <Character look={KID} pose={kid} hold={held} />
      </g>
      <g transform={at(cam, 0.9)}>
        <rect x={-300} y={1250} width={1700} height={900} fill="#7a1a10" />
        <rect x={-300} y={1250} width={1700} height={18} fill="#a8360a" />
        <Plate x={560} y={1300} w={380} />
        <g transform="translate(560 1290)">
          {item === 'jamun' ? <JamunBowl n={lift > 0.5 ? 3 : 4} /> : item === 'paratha' ? <Paratha r={150} butter={melt} /> : <image href={staticFile('pjp/cut/milk.png')} x={110} y={-200} width={78} height={200} />}
        </g>
      </g>
      {item === 'paratha' ? (
        <g style={{mixBlendMode: 'screen'}} transform={at(cam, 0.9)}>
          <ellipse cx={560} cy={1270} rx={120} ry={30} fill="#fff4c4" opacity={0.25 * Math.max(0, melt)} filter="url(#blur8)" />
        </g>
      ) : null}
      {o.festive ? <FestiveDeco cam={cam} t={t} /> : null}
    </Svg>
  );
};

// ------------------------------------------------------------------ MONTAGE
// three uses pop in one after another, the product sits below
export const Montage: SceneFn = ({f, dur, o}) => {
  const items: {k: string; label: string}[] = o.items ?? [];
  const node = (k: string) =>
    k === 'chai' ? <ChaiCup /> : k === 'coffee' ? <CoffeeCup /> : k === 'kheer' ? <KheerBowl /> : k === 'paratha' ? <Paratha r={95} butter={0.5} /> : k === 'toast' ? <Toast /> : k === 'dal' ? <DalBowl /> : k === 'jamun' ? <JamunBowl /> : k === 'barfi' ? <Barfi /> : <Peda />;
  const P = kf(f, [[0, 0], [16, 1]], Easing.out(Easing.back(1.3)));
  return (
    <Svg>
      <defs>
        <radialGradient id="monbg" cx="0.5" cy="0.4" r="0.8">
          <stop offset="0" stopColor="#fff7ea" />
          <stop offset="1" stopColor="#f2c58c" />
        </radialGradient>
      </defs>
      <rect width={1080} height={1920} fill="url(#monbg)" />
      {items.map((it, i) => {
        const at0 = Math.round((dur * 0.8 * i) / items.length);
        const a = kf(f, [[at0, 0], [at0 + 12, 1]], Easing.out(Easing.back(1.7)));
        const x = 200 + i * 340;
        const y = 640 + (i % 2) * 120;
        return (
          <g key={i} transform={`translate(${x} ${y}) scale(${a}) rotate(${(1 - a) * -20})`} opacity={a}>
            <circle r={150} fill="#fff" />
            <circle r={150} fill="none" stroke="#E8792B" strokeWidth={8} />
            <g transform="translate(0 50)">{node(it.k)}</g>
            <text y={215} fontSize={50} fontFamily="PoppinsXB" fill="#7a1a10" textAnchor="middle">{it.label}</text>
          </g>
        );
      })}
      <g transform={`translate(540 1330) scale(${0.7 + 0.3 * P})`} opacity={P}>
        <ellipse cx={0} cy={6} rx={o.w * 0.5} ry={26} fill="rgba(80,30,0,0.25)" filter="url(#blur8)" />
        <image href={staticFile(o.src)} x={-o.w / 2} y={-o.h} width={o.w} height={o.h} style={{filter: 'drop-shadow(0 16px 18px rgba(60,20,0,0.3))'}} />
      </g>
    </Svg>
  );
};

// ------------------------------------------------------------------ THINK
// Priya lists sweets on her fingers; each appears in a thought cloud on its word
export const Think: SceneFn = ({f, dur, w, g, t, o}) => {
  const keys: {re: RegExp; k: string}[] = o.keys ?? [];
  const cam: Cam = {x: 60, y: 40, z: kf(f, [[0, 1.3], [dur, 1.38]])};
  const base: Pose = pose(idle(f, 2), {x: 560, y: 1640, s: 1.5, face: 1, turn: 0.2, smile: 0.8, brow: 0.6, look: -0.2, head: -6, mouth: mouth(w, g + f, 'mom')});
  const count = Math.sin(f / 5) * 10;
  const fr = reach(PRIYA, base, 700 + count, 960);
  const priya: Pose = {...base, shF: fr.sh, elF: fr.el, shB: 30, elB: 100};
  const cloud = kf(f, [[0, 0], [12, 1]], Easing.out(Easing.back(1.4)));
  return (
    <Svg>
      <Kitchen cam={cam} t={t} />
      <FestiveDeco cam={cam} t={t} />
      <g transform={at(cam, 1)}>
        <Character look={PRIYA} pose={priya} />
      </g>
      <KitchenCounter cam={cam} y={1190} t={t} />
      <g transform={`translate(720 250) scale(${cloud})`} opacity={cloud}>
        {[[-200, 20, 120], [-60, -40, 150], [110, -20, 140], [230, 40, 110], [40, 90, 150], [-150, 110, 110]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.95} />
        ))}
        {[[-300, 240, 28], [-350, 320, 18]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.95} />
        ))}
        {keys.map((kk, i) => {
          const wf = wordAt(w, kk.re, g / 30);
          const a = wf === null ? 0 : kf(f, [[wf - g, 0], [wf - g + 10, 1]], Easing.out(Easing.back(1.8)));
          const x = -190 + i * 190;
          return (
            <g key={i} transform={`translate(${x} 70) scale(${a * 1.15})`} opacity={a}>
              {kk.k === 'jamun' ? <JamunBowl n={3} /> : kk.k === 'barfi' ? <Barfi /> : <Peda />}
            </g>
          );
        })}
      </g>
    </Svg>
  );
};

// ------------------------------------------------------------------ FESTIVE
// opening: the decorated home, Priya and the kid excited
export const Festive: SceneFn = ({f, dur, t}) => {
  const cam: Cam = {x: kf(f, [[0, 0], [dur, 30]]), y: kf(f, [[0, 80], [dur, 0]]), z: kf(f, [[0, 1.0], [dur, 1.12]])};
  const priya: Pose = pose(idle(f, 2), {x: 700, y: 1660, s: 1.5, face: -1, turn: 0.35, smile: 0.95, brow: 0.6, shF: 60 + Math.sin(f / 6) * 8, elF: 70, shB: 50, elB: 70});
  const kid: Pose = pose(idle(f, 3), f > 6 ? jump(f - 6) : {}, {x: 380, y: 1720, s: 1.45, face: 1, turn: 0.4, smile: 1, brow: 0.9});
  return (
    <Svg>
      <Room cam={cam} wall="#f6e2c6" wall2="#efcfa5" floor="#b07a52" floorY={1520}>
        <rect x={360} y={360} width={360} height={460} rx={180} fill="#fff1d6" stroke="#d9a35c" strokeWidth={10} />
        {/* rangoli */}
        <g transform="translate(540 1640) scale(1 0.35)">
          {['#d8341c', '#f6c232', '#2f9a6a', '#7a3aa8', '#f08a1c'].map((c, i) => (
            <circle key={i} r={260 - i * 48} fill={c} />
          ))}
          {Array.from({length: 12}, (_, i) => (
            <ellipse key={i} transform={`rotate(${i * 30})`} cx={0} cy={-200} rx={26} ry={60} fill="#fff" opacity={0.9} />
          ))}
        </g>
      </Room>
      <FestiveDeco cam={cam} t={t} />
      <g transform={at(cam, 1)}>
        <Character look={PRIYA} pose={priya} />
        <Character look={KID} pose={kid} />
      </g>
      <g transform={at(cam, 1)}>
        <Sparkles f={f} x={540} y={520} n={5} />
      </g>
    </Svg>
  );
};
