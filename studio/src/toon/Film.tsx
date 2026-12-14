import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame} from 'remotion';
import '../ad/fonts';
import {Captions, Grade, Steam} from '../ad/Overlays';
import type {ToonWords} from './anim';
import {XF, Fade} from './scenes';
import type {SceneFn} from './scenes';
import {FILMS} from './films';
import type {Shot} from './films';
import {ToonEnd} from './End';

export interface ToonProps {
  slug: string;
  words: ToonWords | null;
  captions: boolean;
  audio: boolean;
  [key: string]: unknown;
}

const PRELOAD = ['pjp/cut/paneer.png', 'pjp/cut/milk.png', 'pjp/cut/curd.png', 'pjp/cut/butter.png', 'pjp/cut/khoa.png', 'pjp/rrc-badge.png'];

export const Toon: React.FC<ToonProps> = ({words, captions, audio, slug}) => {
  const [h] = useState(() => delayRender('toon images'));
  useEffect(() => {
    Promise.all(PRELOAD.map((s) => new Promise((r) => {
      const im = new Image();
      im.onload = im.onerror = () => r(null);
      im.src = staticFile(s);
    }))).then(() => continueRender(h));
  }, [h]);
  if (!words) return null;
  const film = FILMS[slug];
  const L = (i: number) => Math.round(words.lines[i].start * 30);
  const total = Math.ceil(words.duration * 30);
  const shots: Shot[] = film.shots(L, words);
  const endAt = L(words.lines.length - 1);
  const fx = film.sfx(L, words, endAt);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {shots.map((s, i) => {
        const to = i + 1 < shots.length ? shots[i + 1].from : endAt;
        const dur = to - s.from;
        return (
          <Sequence key={i} from={s.from} durationInFrames={dur + XF} layout="none">
            <Fade dur={dur}>
              <SceneHost Comp={s.Comp} from={s.from} dur={dur} w={words} o={s.o} />
              {s.steam ? <SteamHost from={s.from} steam={s.steam} /> : null}
            </Fade>
          </Sequence>
        );
      })}
      <Sequence from={endAt} layout="none">
        <Fade dur={total - endAt}>
          <ToonEnd items={film.endItems} dur={total - endAt} />
        </Fade>
      </Sequence>
      <Grade />
      {captions ? (
        <div style={{position: 'absolute', inset: 0, transform: 'translateY(330px)'}}>
          <Captions words={words.words} hideFrom={endAt} />
        </div>
      ) : null}
      {audio ? <Sound words={words} slug={slug} cuts={shots.map((s) => s.from)} fx={fx} /> : null}
    </AbsoluteFill>
  );
};

const SceneHost: React.FC<{Comp: SceneFn; from: number; dur: number; w: ToonWords; o?: Record<string, unknown>}> = ({Comp, from, dur, w, o}) => {
  const f = useCurrentFrame();
  return <Comp f={f} g={from} dur={dur} w={w} t={(from + f) / 30} o={o ?? {}} />;
};

const SteamHost: React.FC<{from: number; steam: (f: number) => [number, number, number][]}> = ({steam}) => {
  const f = useCurrentFrame();
  return <Steam sources={steam(f)} />;
};

const Sound: React.FC<{words: ToonWords; slug: string; cuts: number[]; fx: [number, string, number][]}> = ({words, slug, cuts, fx}) => {
  const all: [number, string, number][] = [...cuts.slice(1).map((c) => [c - 4, 'sfx/whoosh.wav', 0.18] as [number, string, number]), ...fx];
  return (
    <>
      <Audio src={staticFile(`toons/${slug}/vo.wav`)} />
      <Audio
        src={staticFile('music/masala.wav')}
        loop
        volume={(f) => {
          const t = f / 30;
          const speaking = words.lines.some((l) => t >= l.start - 0.1 && t <= l.end + 0.15);
          return (speaking ? 0.11 : 0.24) * interpolate(f, [0, 20], [0, 1], {extrapolateRight: 'clamp'});
        }}
      />
      {all.map(([at, src, v], i) => (
        <Sequence key={i} from={Math.max(0, at)} durationInFrames={90} layout="none">
          <Audio src={staticFile(src)} volume={v} />
        </Sequence>
      ))}
    </>
  );
};
