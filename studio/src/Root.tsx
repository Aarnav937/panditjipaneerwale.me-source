import React from 'react';
import {Composition, staticFile} from 'remotion';
import {Short} from './Short';
import type {ShortProps} from './Short';
import {storySchema} from './types';
import type {WordsFile} from './types';

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Short"
    component={Short}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={1800}
    defaultProps={{slug: 'thumba-rocket', story: null, words: null, captions: true, audio: true} as ShortProps}
    calculateMetadata={async ({props}) => {
      const p = props as ShortProps;
      const story = storySchema.parse(await (await fetch(staticFile(`stories/${p.slug}/story.json`))).json());
      const words = (await (await fetch(staticFile(`stories/${p.slug}/words.json`))).json()) as WordsFile;
      return {
        durationInFrames: Math.ceil((words.duration + 0.6) * 30),
        props: {...p, story, words},
      };
    }}
  />
);
