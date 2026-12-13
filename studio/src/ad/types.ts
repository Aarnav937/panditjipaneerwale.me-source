import {z} from 'zod';

const vec2 = z.tuple([z.number(), z.number()]);

// Camera state for a depth-photo shot. c = crop centre in image coords (0..1, y down),
// z = zoom (1 = cover), o = parallax offset (uv units; near pixels move by o*(depth-focus)).
const cam = z.object({c: vec2, z: z.number().default(1), o: vec2.default([0, 0])});

const item = z.object({
  src: z.string(),
  w: z.number(), // px width at 1080 wide
  x: z.number().default(540),
  y: z.number().default(980), // bottom of the item (where it touches the surface)
  delay: z.number().default(0), // frames after shot start
  tilt: z.number().default(6), // max rotateY degrees of the idle sway
});

const base = {
  line: z.number(), // the script line that starts this shot
  captions: z.boolean().default(true),
  label: z.string().optional(), // small title on the shot
  tag: z.string().optional(), // small location pill at the top
  steam: z.array(z.tuple([z.number(), z.number(), z.number()])).optional(), // [x, y, scale] sources
};

export const shotSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('depth'),
    ...base,
    img: z.string(),
    depth: z.string(),
    fit: z.enum(['cover', 'contain']).default('cover'),
    bg: z.string().optional(), // pre-blurred background for contain
    from: cam,
    to: cam,
    focus: z.number().default(0.5), // depth that stays still (0 far .. 1 near)
    dof: z.number().default(0), // blur strength away from focus
    top: z.number().default(0.42), // contain: vertical centre of the photo (0..1)
  }),
  z.object({
    kind: z.literal('product'),
    ...base,
    items: z.array(item),
    bg: z.string().default('studio'),
  }),
  z.object({
    kind: z.literal('chat'),
    ...base,
    bg: z.string(),
    title: z.string(),
    messages: z.array(z.object({me: z.boolean(), text: z.string(), at: z.number()})), // at = frames after shot start
  }),
  z.object({
    kind: z.literal('end'),
    ...base,
    name: z.tuple([z.string(), z.string()]),
    tagline: z.string(),
    phone: z.string(),
    site: z.string(),
    arabic: z.tuple([z.string(), z.string()]),
    items: z.array(item).default([]),
  }),
]);

export const adSchema = z.object({
  music: z.string().default('music/masala.wav'),
  musicGain: z.number().default(0.32),
  shots: z.array(shotSchema),
});

export type Ad = z.infer<typeof adSchema>;
export type AdShot = z.infer<typeof shotSchema>;
export type AdItem = z.infer<typeof item>;

export interface AdWords {
  duration: number;
  lines: {start: number; end: number}[];
  words: {text: string; start: number; end: number; line: number}[];
}
