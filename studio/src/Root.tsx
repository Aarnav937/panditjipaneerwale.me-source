import React from 'react';
import {Composition, staticFile} from 'remotion';
import {Short} from './Short';
import type {ShortProps} from './Short';
import {storySchema} from './types';
import type {WordsFile} from './types';
import {Ad} from './ad/Ad';
import type {AdProps} from './ad/Ad';
import {adSchema} from './ad/types';
import type {AdWords} from './ad/types';
import {Toon} from './toon/Film';
import {Cast} from './toon/Cast';
import type {ToonProps} from './toon/Film';
import type {ToonWords} from './toon/anim';

export const RemotionRoot: React.FC = () => (
  <>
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

  <Composition
    id="Ad"
    component={Ad}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={900}
    defaultProps={{slug: 'pandit-demo', ad: null, words: null, captions: true, audio: true} as AdProps}
    calculateMetadata={async ({props}) => {
      const p = props as AdProps;
      const ad = adSchema.parse(await (await fetch(staticFile(`ads/${p.slug}/ad.json`))).json());
      const words = (await (await fetch(staticFile(`ads/${p.slug}/words.json`))).json()) as AdWords;
      return {durationInFrames: Math.ceil(words.duration * 30), props: {...p, ad, words}};
    }}
  />
  <Composition
    id="Toon"
    component={Toon}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={900}
    defaultProps={{slug: 'paneer-subah', words: null, captions: true, audio: true} as ToonProps}
    calculateMetadata={async ({props}) => {
      const p = props as ToonProps;
      const words = (await (await fetch(staticFile(`toons/${p.slug}/words.json`))).json()) as ToonWords;
      return {durationInFrames: Math.ceil(words.duration * 30), props: {...p, words}};
    }}
  />
  <Composition id="ToonCast" component={Cast} width={1080} height={1920} fps={30} durationInFrames={90} />
  </>
);
