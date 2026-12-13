import React from 'react';
import {AbsoluteFill, Easing, Html5Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import './fonts';
import {DepthPhoto} from './DepthPhoto';
import type {Cam} from './DepthPhoto';
import {Product} from './Product';
import {Chat} from './Chat';
import {EndCard} from './EndCard';
import {Captions, Grade, Label, Steam, Tag} from './Overlays';
import type {Ad as AdSpec, AdShot, AdWords} from './types';

// Product ads: semi-realistic 2.5D shots built from the shop's own photos and
// product cutouts. The voice is the clock: each shot starts on the first word of
// its script line (lines come from public/ads/<slug>/words.json).

export interface AdProps {
  slug: string;
  ad: AdSpec | null;
  words: AdWords | null;
  captions: boolean;
  audio: boolean;
  [key: string]: unknown;
}

const XF = 8; // crossfade frames

const ease = Easing.inOut(Easing.cubic);
function lerpCam(a: Cam, b: Cam, t: number): Cam {
  const k = ease(Math.min(1, Math.max(0, t)));
  const l = (x: number, y: number) => x + (y - x) * k;
  return {c: [l(a.c[0], b.c[0]), l(a.c[1], b.c[1])], z: l(a.z, b.z), o: [l(a.o[0], b.o[0]), l(a.o[1], b.o[1])]};
}

const ShotView: React.FC<{shot: AdShot; dur: number}> = ({shot, dur}) => {
  const frame = useCurrentFrame();
  let body: React.ReactNode = null;
  if (shot.kind === 'depth') {
    const cam = lerpCam(shot.from as Cam, shot.to as Cam, frame / dur);
    body = <DepthPhoto img={shot.img} depth={shot.depth} cam={cam} focus={shot.focus} dof={shot.dof} fit={shot.fit} bg={shot.bg} top={shot.top} />;
  } else if (shot.kind === 'product') {
    body = <Product items={shot.items} dur={dur} />;
  } else if (shot.kind === 'chat') {
    body = <Chat bg={shot.bg} title={shot.title} messages={shot.messages} dur={dur} />;
  } else if (shot.kind === 'end') {
    body = <EndCard name={shot.name} tagline={shot.tagline} phone={shot.phone} site={shot.site} arabic={shot.arabic} items={shot.items} dur={dur} />;
  }
  return (
    <AbsoluteFill>
      {body}
      {shot.steam ? <Steam sources={shot.steam} /> : null}
      {shot.label ? <Label text={shot.label} /> : null}
      {shot.tag ? <Tag text={shot.tag} /> : null}
    </AbsoluteFill>
  );
};

const Fade: React.FC<{children: React.ReactNode; first: boolean}> = ({children, first}) => {
  const frame = useCurrentFrame();
  const o = first ? 1 : interpolate(frame, [0, XF], [0, 1], {extrapolateRight: 'clamp'});
  return <AbsoluteFill style={{opacity: o}}>{children}</AbsoluteFill>;
};

export const Ad: React.FC<AdProps> = ({slug, ad, words, captions, audio}) => {
  const {fps, durationInFrames} = useVideoConfig();
  if (!ad || !words) return <AbsoluteFill style={{background: '#000'}} />;
  const starts = ad.shots.map((s, i) => (i === 0 ? 0 : Math.round(words.lines[s.line].start * fps)));
  const ends = starts.map((_, i) => (i + 1 < starts.length ? starts[i + 1] : durationInFrames));
  const lastCapShot = ad.shots.findIndex((s) => !s.captions);
  const hideFrom = lastCapShot >= 0 ? starts[lastCapShot] : undefined;
  const speaking = (f: number) => words.words.some((w) => f / fps >= w.start - 0.1 && f / fps <= w.end + 0.15);
  return (
    <AbsoluteFill style={{backgroundColor: '#120604'}}>
      {ad.shots.map((s, i) => {
        const from = Math.max(0, starts[i] - (i === 0 ? 0 : XF));
        const dur = ends[i] - from;
        return (
          <Sequence key={i} from={from} durationInFrames={dur} name={`${i + 1}: ${s.kind} (line ${s.line})`}>
            <Fade first={i === 0}>
              <ShotView shot={s} dur={dur} />
            </Fade>
          </Sequence>
        );
      })}
      <Grade />
      {captions ? <Captions words={words.words} hideFrom={hideFrom} /> : null}
      {audio ? (
        <>
          <Html5Audio src={staticFile(`ads/${slug}/vo.wav`)} />
          <Html5Audio
            src={staticFile(ad.music)}
            volume={(f) => interpolate(f, [0, 8, durationInFrames - 24, durationInFrames], [0, 1, 1, 0], {extrapolateRight: 'clamp'}) * (speaking(f) ? ad.musicGain * 0.45 : ad.musicGain)}
          />
          {starts.slice(1).map((f, i) => (
            <Sequence key={i} from={Math.max(0, f - 6)} durationInFrames={30}>
              <Html5Audio src={staticFile('sfx/whoosh.wav')} volume={0.12} />
            </Sequence>
          ))}
          {ad.shots.flatMap((s, i) =>
            s.kind === 'chat'
              ? s.messages.map((m, k) => (
                  <Sequence key={`m${i}${k}`} from={Math.max(0, starts[i] - (i === 0 ? 0 : XF)) + m.at} durationInFrames={30}>
                    <Html5Audio src={staticFile('sfx/pop.wav')} volume={0.3} />
                  </Sequence>
                ))
              : [],
          )}
        </>
      ) : null}
    </AbsoluteFill>
  );
};
