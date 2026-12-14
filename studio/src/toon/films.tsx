import type {AdItem} from '../ad/types';
import type {ToonWords} from './anim';
import {Dawn, Door, Dinner, Fridge, Home, Message, Pack, Ride, Shop} from './scenes';
import type {SceneFn} from './scenes';
import {Festive, Hero, Montage, ShopShow, StoveScene, TableKid, Think, WalkIn} from './scenes2';

// One entry per product film. Shots start on their voice line ("the voice is the clock").
export interface Shot {from: number; Comp: SceneFn; steam?: (f: number) => [number, number, number][]; o?: Record<string, unknown>}
type Fx = [number, string, number][];
export interface FilmDef {shots: (L: (i: number) => number, w: ToonWords) => Shot[]; sfx: (L: (i: number) => number, w: ToonWords, endAt: number) => Fx; endItems: AdItem[]}

const lineEnd = (w: ToonWords, i: number) => Math.round(w.lines[i].end * 30);
const lineAt = (w: ToonWords, i: number, u: number) => Math.round((w.lines[i].start + (w.lines[i].end - w.lines[i].start) * u) * 30);

// real pack photos (Al Dayaa milk & butter are sold by Pandit Ji, not made by them)
const MILK = {src: 'pjp/cut/milk.png', w: 96, h: 246};
const BUTTER = {src: 'pjp/cut/butter.png', w: 190, h: 156};
const KHOA = {src: 'pjp/cut/khoa.png', w: 230, h: 135};

const side = (main: string, w: number): AdItem[] => [
  {src: 'pjp/cut/' + main + '.png', w, x: 540, y: 1800, delay: 16, tilt: 3},
  ...(main === 'paneer' ? [{src: 'pjp/cut/khoa.png', w: 230, x: 205, y: 1770, delay: 22, tilt: -4}] : [{src: 'pjp/cut/paneer.png', w: 250, x: 205, y: 1770, delay: 22, tilt: -4}]),
  {src: 'pjp/cut/butter.png', w: 190, x: 885, y: 1770, delay: 28, tilt: 4},
];

export const FILMS: Record<string, FilmDef> = {
  'paneer-subah': {
    shots: (L) => [
      {from: 0, Comp: Dawn},
      {from: L(1), Comp: Shop, steam: () => [[560, 1000, 0.9]]},
      {from: L(2), Comp: Home},
      {from: L(4), Comp: Fridge},
      {from: L(5), Comp: Message, o: {kw: /whatsapp|व्हाट्स/}},
      {from: L(6), Comp: Pack},
      {from: L(7), Comp: Ride},
      {from: L(9) - 6, Comp: Door},
      {from: L(10), Comp: Dinner, steam: () => [[540, 1150, 0.7]]},
    ],
    sfx: (L, w, endAt) => [
      [lineAt(w, 4, 0.6), 'sfx/thud.wav', 0.5],
      [lineAt(w, 5, 0.8), 'sfx/pop.wav', 0.5],
      [L(6) + 6, 'sfx/ding.wav', 0.45],
      [L(7) + 2, 'sfx/horn.wav', 0.25],
      [L(9) - 12, 'sfx/bell.wav', 0.45],
      [L(9) + 6, 'sfx/cheer.wav', 0.25],
      [endAt + 20, 'sfx/sparkle.wav', 0.35],
    ],
    endItems: side('paneer', 380),
  },

  'doodh-subah': {
    shots: (L) => [
      {from: 0, Comp: Dawn},
      {from: L(1), Comp: StoveScene, o: {kind: 'chai', kid: true}, steam: () => [[380, 1000, 0.8]]},
      {from: L(2), Comp: Message, o: {text: 'Pandit Ji, 1 bottle organic doodh bhej dijiye 🙏', at: 0.55}},
      {from: L(3), Comp: ShopShow, o: MILK},
      {from: L(4), Comp: Hero, o: {src: MILK.src, w: 260, h: 667, labels: ['Organic Fresh Milk', 'Al Dayaa · 1.5 L']}},
      {from: L(5) - 4, Comp: TableKid, o: {item: 'glass'}},
      {from: L(6), Comp: Montage, o: {src: MILK.src, w: 170, h: 436, items: [{k: 'chai', label: 'Chai'}, {k: 'coffee', label: 'Coffee'}, {k: 'kheer', label: 'Kheer'}]}},
      {from: L(7), Comp: Ride},
    ],
    sfx: (L, w, endAt) => [
      
      [lineAt(w, 2, 0.55), 'sfx/ding.wav', 0.45],
      [L(3) + 18, 'sfx/pop.wav', 0.45],
      [L(4) + 8, 'sfx/sparkle.wav', 0.35],
      [L(5) + 4, 'sfx/cheer.wav', 0.2],
      [L(7) + 2, 'sfx/horn.wav', 0.25],
      [endAt + 20, 'sfx/sparkle.wav', 0.35],
    ],
    endItems: [{src: 'pjp/cut/milk.png', w: 150, x: 540, y: 1800, delay: 16, tilt: 2}, {src: 'pjp/cut/paneer.png', w: 250, x: 205, y: 1770, delay: 22, tilt: -4}, {src: 'pjp/cut/butter.png', w: 190, x: 885, y: 1770, delay: 28, tilt: 4}],
  },

  'khoya-mithai': {
    shots: (L) => [
      {from: 0, Comp: Festive},
      {from: L(1), Comp: Think, o: {keys: [{re: /gulab|गुलाब/, k: 'jamun'}, {re: /barfi|बर्फी/, k: 'barfi'}, {re: /peda|पेड़ा|पेडा/, k: 'peda'}]}},
      {from: L(2), Comp: WalkIn},
      {from: L(3), Comp: ShopShow, o: KHOA},
      {from: L(4), Comp: Hero, o: {src: KHOA.src, w: 620, h: 364, labels: ['Khoa / Mava', '500 g · 1 kg']}},
      {from: L(5), Comp: StoveScene, o: {kind: 'kadhai', festive: true}, steam: () => [[380, 1060, 1], [300, 1080, 0.7]]},
      {from: L(6) - 4, Comp: TableKid, o: {item: 'jamun', festive: true}},
    ],
    sfx: (L, w, endAt) => [
      [L(0) + 10, 'sfx/bell.wav', 0.3],
      [L(2) + 30, 'sfx/bell.wav', 0.35],
      [L(3) + 18, 'sfx/pop.wav', 0.45],
      [L(4) + 8, 'sfx/sparkle.wav', 0.35],
      [L(6) + 4, 'sfx/cheer.wav', 0.2],
      [endAt + 20, 'sfx/sparkle.wav', 0.35],
    ],
    endItems: side('khoa', 360),
  },

  'makkhan-paratha': {
    shots: (L) => [
      {from: 0, Comp: StoveScene, o: {kind: 'tawa'}, steam: () => [[380, 1060, 0.8]]},
      {from: L(1) - 4, Comp: TableKid, o: {item: 'paratha', plain: true}, steam: () => [[560, 1180, 0.6]]},
      {from: L(2), Comp: ShopShow, o: BUTTER},
      {from: L(3), Comp: Hero, o: {src: BUTTER.src, w: 560, h: 460, labels: ['Organic White Butter', 'Al Dayaa · 250 g']}},
      {from: L(4), Comp: Montage, o: {src: BUTTER.src, w: 400, h: 328, items: [{k: 'paratha', label: 'Paratha'}, {k: 'toast', label: 'Toast'}, {k: 'dal', label: 'Tadka'}]}},
      {from: L(5), Comp: Message, o: {kw: /whatsapp|व्हाट्स/, text: 'Pandit Ji, 1 white butter bhej dijiye 🙏'}},
      {from: L(6) - 4, Comp: TableKid, o: {item: 'paratha'}, steam: () => [[560, 1180, 0.6]]},
    ],
    sfx: (L, w, endAt) => [
      [lineAt(w, 0, 0.45), 'sfx/whoosh.wav', 0.3],
      [L(2) + 18, 'sfx/pop.wav', 0.45],
      [L(3) + 8, 'sfx/sparkle.wav', 0.35],
      [lineAt(w, 5, 0.5), 'sfx/ding.wav', 0.45],
      [L(6) + 4, 'sfx/cheer.wav', 0.25],
      [endAt + 20, 'sfx/sparkle.wav', 0.35],
    ],
    endItems: [{src: 'pjp/cut/butter.png', w: 280, x: 540, y: 1800, delay: 16, tilt: 3}, {src: 'pjp/cut/paneer.png', w: 250, x: 205, y: 1770, delay: 22, tilt: -4}, {src: 'pjp/cut/milk.png', w: 115, x: 885, y: 1780, delay: 28, tilt: 4}],
  },
};
export {lineEnd};
