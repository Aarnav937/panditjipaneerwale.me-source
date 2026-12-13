import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import type {AdItem} from './types';

// Product hero: real product cutouts (scripts/cutout.py) standing on a marble
// surface in a warm studio, with a contact shadow, a soft reflection, a slow
// 3D sway and a light sweep clipped to the product's own silhouette.

export const Studio: React.FC<{dur: number}> = ({dur}) => {
  const f = useCurrentFrame();
  const glow = interpolate(f, [0, dur], [0.9, 1.08]);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(120% 70% at 50% 34%, #8a3a14 0%, #4a1309 45%, #1e0604 100%)'}} />
      <AbsoluteFill
        style={{
          background: `radial-gradient(60% 40% at ${62 + f * 0.02}% 22%, rgba(255,190,110,${0.42 * glow}) 0%, rgba(255,150,60,0) 70%)`,
          mixBlendMode: 'screen',
        }}
      />
      <div style={{position: 'absolute', left: -300, right: -300, top: 1040, height: 1400, perspective: 900, perspectiveOrigin: '50% 0%'}}>
        <Img
          src={staticFile('pjp/plate-marble.webp')}
          style={{width: '100%', height: '100%', objectFit: 'cover', transform: 'rotateX(62deg)', transformOrigin: '50% 0%', filter: 'brightness(0.8) sepia(0.4) saturate(1.15)'}}
        />
      </div>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(30,6,4,0) 53%, rgba(40,10,4,0.45) 54.5%, rgba(40,10,4,0.1) 62%, rgba(30,6,3,0.25) 80%, rgba(20,4,2,0.7) 100%)'}} />
    </AbsoluteFill>
  );
};

const Cut: React.FC<{src: string; w: number; sweep?: number; style?: React.CSSProperties}> = ({src, w, sweep, style}) => {
  const mask = `url(${staticFile(src)})`;
  return (
    <div style={{position: 'absolute', left: -w / 2, bottom: 0, width: w, ...style}}>
      <Img src={staticFile(src)} style={{display: 'block', width: '100%'}} />
      {sweep !== undefined ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            WebkitMaskImage: mask,
            maskImage: mask,
            WebkitMaskSize: '100% 100%',
            maskSize: '100% 100%',
            background: `linear-gradient(105deg, rgba(255,255,255,0) ${(sweep - 0.22) * 100}%, rgba(255,244,220,0.6) ${sweep * 100}%, rgba(255,255,255,0) ${(sweep + 0.22) * 100}%)`,
            mixBlendMode: 'screen',
          }}
        />
      ) : null}
    </div>
  );
};

export const ProductItem: React.FC<{it: AdItem; dur: number}> = ({it, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const f = frame - it.delay;
  const inT = interpolate(f, [0, 16], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const rise = (1 - inT) * 140;
  const sway = Math.sin((frame / fps) * 1.1 + it.x * 0.01) * it.tilt;
  const push = interpolate(frame, [0, Math.max(1, dur)], [1, 1.05]);
  const sweep = interpolate(f, [10, 42], [-0.4, 1.4], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad)});
  return (
    <div style={{position: 'absolute', left: it.x, top: it.y, opacity: inT, transform: `scale(${push})`, transformOrigin: '50% 0%'}}>
      <div
        style={{
          position: 'absolute',
          left: -it.w * 0.52,
          top: -it.w * 0.05,
          width: it.w * 1.04,
          height: it.w * 0.1,
          borderRadius: '50%',
          background: 'radial-gradient(closest-side, rgba(0,0,0,0.6), rgba(0,0,0,0))',
        }}
      />
      <div style={{position: 'absolute', left: 0, top: 0, transform: `translateY(${rise * 0.3}px) perspective(1400px) rotateY(${sway}deg) scaleY(-1)`, transformOrigin: '50% 0%', opacity: 0.14}}>
        <Cut src={it.src} w={it.w} style={{WebkitMaskImage: 'linear-gradient(0deg, #000 0%, transparent 40%)', maskImage: 'linear-gradient(0deg, #000 0%, transparent 40%)'}} />
      </div>
      <div style={{position: 'absolute', left: 0, top: 0, transform: `translateY(${rise}px) perspective(1400px) rotateY(${sway}deg)`, transformOrigin: '50% 100%'}}>
        <Cut src={it.src} w={it.w} sweep={sweep} style={{filter: 'drop-shadow(0 18px 24px rgba(0,0,0,0.35))'}} />
      </div>
    </div>
  );
};

export const Product: React.FC<{items: AdItem[]; dur: number}> = ({items, dur}) => (
  <AbsoluteFill>
    <Studio dur={dur} />
    {items.map((it, i) => (
      <ProductItem key={i} it={it} dur={dur} />
    ))}
  </AbsoluteFill>
);
