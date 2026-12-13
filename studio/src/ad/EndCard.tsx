import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ARABIC, SANS, SERIF} from './fonts';
import {ProductItem} from './Product';
import type {AdItem} from './types';

// Brand end card: saffron/maroon/gold (the website's palette), name, tagline,
// WhatsApp number, website, and an Arabic line (UAE consumer ads must be in Arabic;
// other languages may be added).

const GOLD = '#E9C46A';

const Ornament: React.FC<{r: number; t: number}> = ({r, t}) => {
  const petals = 24;
  return (
    <svg width={r * 2} height={r * 2} viewBox={`${-r} ${-r} ${r * 2} ${r * 2}`} style={{position: 'absolute', left: 540 - r, top: 640 - r, opacity: 0.22, transform: `rotate(${t * 6}deg)`}}>
      {Array.from({length: petals}, (_, i) => {
        const a = (i / petals) * Math.PI * 2;
        return <ellipse key={i} cx={Math.cos(a) * r * 0.62} cy={Math.sin(a) * r * 0.62} rx={r * 0.3} ry={r * 0.075} transform={`rotate(${(a * 180) / Math.PI} ${Math.cos(a) * r * 0.62} ${Math.sin(a) * r * 0.62})`} fill="none" stroke={GOLD} strokeWidth={2} />;
      })}
      <circle r={r * 0.32} fill="none" stroke={GOLD} strokeWidth={2} />
      <circle r={r * 0.95} fill="none" stroke={GOLD} strokeWidth={1.5} strokeDasharray="4 10" />
    </svg>
  );
};

export const EndCard: React.FC<{name: [string, string]; tagline: string; phone: string; site: string; arabic: [string, string]; items: AdItem[]; dur: number}> = ({name, tagline, phone, site, arabic, items, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ap = (d: number) => interpolate(frame - d, [0, 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const lift = (d: number) => ({opacity: ap(d), transform: `translateY(${(1 - ap(d)) * 40}px)`});
  return (
    <AbsoluteFill style={{background: 'radial-gradient(110% 70% at 50% 35%, #7a1a10 0%, #3a0712 55%, #1a0408 100%)'}}>
      <Ornament r={430} t={frame / fps} />
      <div style={{position: 'absolute', top: 360, width: '100%', textAlign: 'center', ...lift(0)}}>
        <div style={{fontFamily: SERIF, fontWeight: 700, fontSize: 150, color: GOLD, lineHeight: 1, textShadow: '0 6px 30px rgba(0,0,0,0.45)'}}>{name[0]}</div>
        <div style={{fontFamily: SERIF, fontWeight: 700, fontSize: 104, color: '#FFF4E6', lineHeight: 1.15}}>{name[1]}</div>
      </div>
      <div style={{position: 'absolute', top: 650, width: '100%', textAlign: 'center', ...lift(8)}}>
        <div style={{width: 220, height: 3, margin: '0 auto 26px', background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)`}} />
        <div style={{fontFamily: SERIF, fontStyle: 'italic', fontWeight: 600, fontSize: 64, color: '#FFD9A0'}}>{tagline}</div>
      </div>
      <div style={{position: 'absolute', top: 820, width: '100%', textAlign: 'center', ...lift(16)}}>
        <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, background: '#1f6f5c', color: '#fff', borderRadius: 60, padding: '20px 44px', fontFamily: SANS, fontSize: 46, boxShadow: '0 10px 30px rgba(0,0,0,0.35)'}}>
          <svg width={44} height={44} viewBox="0 0 24 24"><path fill="none" stroke="#fff" strokeWidth={2} strokeLinejoin="round" d="M4 5h16v11H9l-5 4z" /><circle cx={9} cy={10.5} r={1.2} fill="#fff" /><circle cx={12} cy={10.5} r={1.2} fill="#fff" /><circle cx={15} cy={10.5} r={1.2} fill="#fff" /></svg>
          {phone}
        </div>
        <div style={{marginTop: 26, fontFamily: SANS, fontSize: 40, color: '#FFE7C2', letterSpacing: 1}}>{site}</div>
      </div>
      <div style={{position: 'absolute', top: 1090, width: '100%', textAlign: 'center', direction: 'rtl', fontFamily: ARABIC, fontWeight: 700, ...lift(24)}}>
        <div style={{fontSize: 56, color: GOLD}}>{arabic[0]}</div>
        <div style={{fontSize: 38, color: '#FFE7C2', marginTop: 6}}>{arabic[1]}</div>
      </div>
      {items.map((it, i) => (
        <ProductItem key={i} it={it} dur={dur} />
      ))}
    </AbsoluteFill>
  );
};
