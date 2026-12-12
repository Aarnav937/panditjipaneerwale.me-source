import React, {useMemo} from 'react';
import {AbsoluteFill, Html5Audio, Sequence, staticFile, useVideoConfig, interpolate} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {resolveShots, cueFrame} from './engine/cues.js';
import {Scene} from './scene/Scene';
import {Board} from './scene/Board';
import {Captions, Flash, Lens, SpeedLines, Vignette} from './overlay/Overlays';
import type {Shot, Story, WordsFile} from './types';

export interface ShortProps {
  slug: string;
  story: Story | null;
  words: WordsFile | null;
  captions: boolean;
  audio: boolean;
  [key: string]: unknown;
}

const ShotView: React.FC<{shot: Shot; story: Story; words: WordsFile}> = ({shot, story, words}) => {
  const {width, height} = useVideoConfig();
  const fx = shot.fx ?? [];
  return (
    <AbsoluteFill>
      {shot.type === 'board' ? (
        <Board shot={shot} words={words.words} />
      ) : (
        <ThreeCanvas width={width} height={height} shadows flat gl={{antialias: true, preserveDrawingBuffer: true}} camera={{fov: 35, position: [0, 1.4, 5]}}>
          <Scene shot={shot} story={story} words={words.words} />
        </ThreeCanvas>
      )}
      {fx.includes('lens') && <Lens />}
      {fx.includes('vignette') && <Vignette />}
      {fx.includes('speedlines') && <SpeedLines seed={'sl' + shot.index} />}
      {fx.includes('flash') && <Flash />}
    </AbsoluteFill>
  );
};

export const Short: React.FC<ShortProps> = ({slug, story, words, captions, audio}) => {
  const {fps, durationInFrames} = useVideoConfig();
  const shots = useMemo(() => (story && words ? (resolveShots(story, words.words, fps, durationInFrames) as Shot[]) : []), [story, words, fps, durationInFrames]);
  if (!story || !words) return <AbsoluteFill style={{background: '#222'}} />;
  const w = words.words;

  // auto SFX: whoosh on camera bursts, pop on sprites, plus explicit cues
  const sfx: {frame: number; file: string; volume: number}[] = [];
  for (const s of shots) {
    if (s.index > 0 && s.cam.to && (s.cam.ease ?? 'burst') === 'burst') sfx.push({frame: s.startFrame, file: 'whoosh.wav', volume: 0.35});
    for (const a of s.actors ?? []) {
      for (const c of a.cues ?? []) {
        if (c.sprite) sfx.push({frame: cueFrame(w, c.at, s.startWord, fps), file: c.sprite === 'sparkle' ? 'sparkle.wav' : 'pop.wav', volume: 0.5});
      }
      if (a.showAt) sfx.push({frame: cueFrame(w, a.showAt, s.startWord, fps), file: 'pop.wav', volume: 0.45});
    }
    for (const e of s.sfx ?? []) sfx.push({frame: cueFrame(w, e.at, s.startWord, fps), file: e.file, volume: e.volume ?? 0.6});
  }

  // music ducks ~9 dB under speech
  const speaking = (f: number) => {
    const t = f / fps;
    return w.some((x) => t >= x.start - 0.1 && t <= x.end + 0.15);
  };

  return (
    <AbsoluteFill style={{background: '#000'}}>
      {shots.map((s) => (
        <Sequence key={s.index} from={s.startFrame} durationInFrames={s.endFrame - s.startFrame} name={`${s.index + 1}: ${s.at}`}>
          <ShotView shot={s} story={story} words={words} />
        </Sequence>
      ))}
      {captions && <Captions words={w} />}
      {audio && (
        <>
          <Html5Audio src={staticFile(`stories/${slug}/vo.wav`)} />
          <Html5Audio
            src={staticFile(`music/${story.music ?? 'cheerful'}.wav`)}
            loop
            volume={(f) => interpolate(f, [0, 10, durationInFrames - 20, durationInFrames], [0, 1, 1, 0], {extrapolateRight: 'clamp'}) * (speaking(f) ? 0.11 : 0.3)}
          />
          {sfx.map((e, i) => (
            <Sequence key={i} from={e.frame} durationInFrames={Math.min(90, durationInFrames - e.frame)}>
              <Html5Audio src={staticFile(`sfx/${e.file}`)} volume={e.volume} />
            </Sequence>
          ))}
        </>
      )}
    </AbsoluteFill>
  );
};
