import {z} from 'zod';

const v3 = z.tuple([z.number(), z.number(), z.number()]);
export type V3 = [number, number, number];

const camKey = z.object({pos: v3, target: v3, fov: z.number().optional()});
export type CamKey = {pos: V3; target: V3; fov?: number};

const cue = z.object({
  at: z.string(),
  face: z.string().optional(),
  pose: z.string().optional(),
  item: z.string().optional(),
  sprite: z.string().optional(),
});

const actor = z.object({
  id: z.string(),
  card: z.string().optional(), // prop card instead of a cast member
  label: z.string().optional(),
  pos: z.tuple([z.number(), z.number()]), // [x, z]
  y: z.number().optional(),
  face: z.string().optional(),
  pose: z.string().optional(),
  item: z.string().optional(),
  scale: z.number().optional(),
  flip: z.boolean().optional(),
  showAt: z.string().optional(),
  move: z.object({to: z.tuple([z.number(), z.number()]), at: z.string().optional(), frames: z.number().optional()}).optional(),
  cues: z.array(cue).optional(),
});

const prop = z.object({
  kind: z.string(),
  pos: v3.optional(),
  rot: z.number().optional(),
  scale: z.number().optional(),
  color: z.string().optional(),
  launchAt: z.string().optional(),
  growAt: z.string().optional(),
  speed: z.number().optional(),
  seed: z.string().optional(),
});

const board = z.object({
  kind: z.enum(['globe', 'route', 'split', 'grid', 'bars', 'title']),
  title: z.string().optional(),
  zoom: z.tuple([z.number(), z.number()]).optional(),
  focus: z.tuple([z.number(), z.number()]).optional(),
  cues: z.record(z.string()).optional(),
  labels: z.array(z.string()).optional(),
  points: z.array(z.tuple([z.number(), z.number()])).optional(),
  values: z.array(z.number()).optional(),
  colors: z.array(z.string()).optional(),
  bg: z.string().optional(),
});

export const shotSchema = z.object({
  at: z.string(),
  type: z.enum(['3d', 'board']).optional(),
  world: z.string().optional(),
  light: z.string().optional(),
  cam: z.object({
    from: camKey,
    to: camKey.partial().optional(),
    ease: z.enum(['burst', 'slow']).optional(),
    dutch: z.number().optional(),
    shakeAt: z.string().optional(),
  }),
  actors: z.array(actor).optional(),
  props: z.array(prop).optional(),
  sparkles: v3.optional(),
  board: board.optional(),
  fx: z.array(z.enum(['speedlines', 'flash', 'vignette', 'lens'])).optional(),
  sfx: z.array(z.object({at: z.string(), file: z.string(), volume: z.number().optional()})).optional(),
});

export const storySchema = z.object({
  slug: z.string(),
  title: z.string(),
  music: z.string().optional(),
  voices: z.record(z.object({voice: z.string(), rate: z.string().optional(), pitch: z.string().optional()})),
  cast: z.record(z.any()),
  shots: z.array(shotSchema),
});

export type Story = z.infer<typeof storySchema>;
export type ShotSpec = z.infer<typeof shotSchema>;
export type ActorSpec = z.infer<typeof actor>;
export type Shot = ShotSpec & {index: number; startWord: number; startFrame: number; endFrame: number; cam: ShotSpec['cam'] & {from: CamKey; to?: Partial<CamKey>}};
export interface Word {text: string; start: number; end: number; speaker?: string; line?: number}
export interface WordsFile {duration: number; words: Word[]}
