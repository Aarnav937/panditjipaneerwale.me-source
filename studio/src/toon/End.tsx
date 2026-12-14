import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ARABIC, SANS, SERIF} from '../ad/fonts';
import {ProductItem} from '../ad/Product';
import type {AdItem} from '../ad/types';
import {Character, reach} from './rig';
import {PANDIT, idle, pose} from './anim';
import {Defs} from './sets';

// End card for the character films: the RRC / Pandit Ji Paneer Wale badge on the
// brand orange, tagline, contact, Arabic line (UAE), products, and Pandit Ji waving.
export const ToonEnd: React.FC<{items: AdItem[]; dur: number}> = ({items, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pop = spring({frame, fps, config: {damping: 11, stiffness: 120}});
  const ap = (d: number) => interpolate(frame - d, [0, 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const lift = (d: number) => ({opacity: ap(d), transform: `translateY(${(1 - ap(d)) * 40}px)`});
  const float = Math.sin(frame / 22) * 6;
  const wave = Math.sin(frame / 4) * 16;
  const pj0 = pose(idle(frame, 1), {x: 560, y: 2180, s: 1.75, face: -1, turn: 0.2, smile: 1, brow: 0.5, shB: 10, elB: 20});
  const hand = reach(PANDIT, pj0, 395 + wave * 1.6, 1215 - Math.abs(wave) * 0.6);
  const pj = {...pj0, shF: hand.sh, elF: hand.el};
  return (
    <AbsoluteFill style={{background: 'linear-gradient(160deg, #EE6F33 0%, #F28C38 55%, #F6AE48 100%)'}}>
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        <path d="M -40 1320 C 260 1180 520 1420 1120 1180 L 1120 1960 L -40 1960 Z" fill="#fff" opacity={0.14} />
        <path d="M -40 1430 C 320 1300 640 1520 1120 1340 L 1120 1960 L -40 1960 Z" fill="#fff" opacity={0.12} />
      </svg>
      <div style={{position: 'absolute', left: 540 - 230, top: 70 + float, width: 460, height: 460, transform: `scale(${0.4 + 0.6 * pop}) rotate(${(1 - pop) * -25}deg)`, opacity: Math.min(1, pop * 2)}}>
        <Img src={staticFile('pjp/rrc-badge.png')} style={{width: 460, height: 460, filter: 'drop-shadow(0 18px 30px rgba(90,30,0,0.35))'}} />
      </div>
      <div style={{position: 'absolute', top: 555, width: '100%', textAlign: 'center', ...lift(10)}}>
        <div style={{fontFamily: SERIF, fontStyle: 'italic', fontWeight: 600, fontSize: 66, color: '#FFFFFF', textShadow: '0 4px 18px rgba(120,40,0,0.35)'}}>Taazgi ka bharosa</div>
      </div>
      <div style={{position: 'absolute', top: 655, width: '100%', textAlign: 'center', ...lift(16)}}>
        <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, background: '#1f6f5c', color: '#fff', borderRadius: 60, padding: '18px 42px', fontFamily: SANS, fontSize: 46, boxShadow: '0 10px 30px rgba(90,30,0,0.35)'}}>
          <svg width={44} height={44} viewBox="0 0 24 24"><path fill="none" stroke="#fff" strokeWidth={2} strokeLinejoin="round" d="M4 5h16v11H9l-5 4z" /><circle cx={9} cy={10.5} r={1.2} fill="#fff" /><circle cx={12} cy={10.5} r={1.2} fill="#fff" /><circle cx={15} cy={10.5} r={1.2} fill="#fff" /></svg>
          +971 52 467 6306
        </div>
        <div style={{marginTop: 22, fontFamily: SANS, fontSize: 40, color: '#FFF6E8', letterSpacing: 1}}>panditjipaneerwale.me</div>
      </div>
      <div style={{position: 'absolute', top: 870, width: '100%', textAlign: 'center', direction: 'rtl', fontFamily: ARABIC, fontWeight: 700, ...lift(22)}}>
        <div style={{fontSize: 54, color: '#FFFFFF'}}>بانديت جي بانير والي</div>
        <div style={{fontSize: 36, color: '#FFF1DC', marginTop: 4}}>اطلب عبر واتساب · توصيل مجاني في أبوظبي</div>
      </div>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', opacity: ap(20), transform: `translateY(${(1 - ap(20)) * 120}px)`}}>
        <Defs />
        <Character look={PANDIT} pose={pj} />
      </svg>
      {items.map((it, i) => (
        <ProductItem key={i} it={it} dur={dur} />
      ))}
    </AbsoluteFill>
  );
};
