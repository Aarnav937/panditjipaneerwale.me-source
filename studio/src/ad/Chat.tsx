import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {SANS} from './fonts';

// A generic messaging-app phone (no third-party logos) floating in 3D over a
// blurred warm background. Messages pop in at their frame offsets.

const UI = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const Chat: React.FC<{bg: string; title: string; messages: {me: boolean; text: string; at: number}[]; dur: number}> = ({bg, title, messages, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const inT = interpolate(frame, [0, 18], [0, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const ry = interpolate(frame, [0, dur], [-16, -6]);
  const rx = 6 + Math.sin(frame / fps) * 1.2;
  const float = Math.sin((frame / fps) * 1.4) * 8;
  const W = 660;
  const H = 1040;
  return (
    <AbsoluteFill>
      <Img src={staticFile(bg)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.08 + frame * 0.0006})`}} />
      <AbsoluteFill style={{background: 'radial-gradient(80% 60% at 50% 45%, rgba(60,14,6,0.15), rgba(25,5,3,0.7))'}} />
      <div style={{position: 'absolute', left: 540 - W / 2, top: 160 + (1 - inT) * 260 + float, width: W, height: H, perspective: 1600, opacity: inT}}>
        <div
          style={{
            width: '100%',
            height: '100%',
            transform: `rotateY(${ry}deg) rotateX(${rx}deg)`,
            borderRadius: 86,
            background: 'linear-gradient(145deg, #2b2b2e, #0d0d0f)',
            padding: 18,
            boxShadow: '0 60px 120px rgba(0,0,0,0.6), inset 0 0 0 3px rgba(255,255,255,0.08)',
          }}
        >
          <div style={{width: '100%', height: '100%', borderRadius: 70, overflow: 'hidden', background: '#efe6dc', position: 'relative', fontFamily: UI}}>
            {/* header */}
            <div style={{height: 190, background: '#1f6f5c', display: 'flex', alignItems: 'flex-end', padding: '0 34px 26px', gap: 22}}>
              <div style={{width: 88, height: 88, borderRadius: 44, background: 'linear-gradient(135deg,#FF8A1F,#C2410C)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontFamily: SANS, fontSize: 34}}>PJ</div>
              <div style={{color: '#fff'}}>
                <div style={{fontSize: 34, fontWeight: 700}}>{title}</div>
                <div style={{fontSize: 24, opacity: 0.85}}>online</div>
              </div>
            </div>
            {/* messages */}
            <div style={{padding: '40px 30px', display: 'flex', flexDirection: 'column', gap: 26}}>
              {messages.map((m, i) => {
                const t = interpolate(frame - m.at, [0, 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(1.6))});
                const typing = !m.me && frame >= m.at - 22 && frame < m.at;
                if (typing)
                  return (
                    <div key={i} style={{alignSelf: 'flex-start', background: '#fff', borderRadius: 28, padding: '22px 30px', display: 'flex', gap: 10}}>
                      {[0, 1, 2].map((k) => (
                        <div key={k} style={{width: 14, height: 14, borderRadius: 7, background: '#9a9a9a', opacity: 0.4 + 0.6 * Math.max(0, Math.sin(frame / 3 - k))}} />
                      ))}
                    </div>
                  );
                if (t <= 0) return null;
                return (
                  <div
                    key={i}
                    style={{
                      alignSelf: m.me ? 'flex-end' : 'flex-start',
                      maxWidth: '82%',
                      background: m.me ? '#d6f5c9' : '#ffffff',
                      color: '#1b1b1b',
                      borderRadius: 28,
                      borderTopRightRadius: m.me ? 6 : 28,
                      borderTopLeftRadius: m.me ? 28 : 6,
                      padding: '22px 28px',
                      fontSize: 36,
                      lineHeight: 1.3,
                      boxShadow: '0 3px 6px rgba(0,0,0,0.08)',
                      transform: `scale(${0.6 + 0.4 * t})`,
                      transformOrigin: m.me ? '100% 0%' : '0% 0%',
                      opacity: t,
                    }}
                  >
                    {m.text}
                    <div style={{fontSize: 22, color: '#7a7a7a', textAlign: 'right', marginTop: 6}}>{m.me ? '10:42 ✓✓' : '10:42'}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
