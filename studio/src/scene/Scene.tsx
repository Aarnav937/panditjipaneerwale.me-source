// One 3D shot: camera, lighting, world, props, billboard character cards, sprites.
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {Easing, interpolate, useCurrentFrame} from 'remotion';
import {characterTexture, propTexture, spriteTexture, PROP_CARDS, CW, CH} from '../cast/draw';
import type {Face, Pose, Item, Look, SpriteKind} from '../cast/draw';
import {LIGHTS, Lighting, World} from '../world/worlds';
import type {LightName} from '../world/worlds';
import {Prop} from '../world/props';
import {cueFrame} from '../engine/cues.js';
import {rnd} from '../world/kit';
import type {Shot, Word, Story, V3, CamKey, ActorSpec} from '../types';

const FPS = 30;

// ---------- camera ----------
function lerp3(a: V3, b: V3, t: number): V3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function cameraAt(shot: Shot, local: number, dur: number, words: Word[]) {
  const c = shot.cam;
  const from: CamKey = c.from;
  const to: CamKey = {...from, ...(c.to ?? {})};
  if (!c.to) {
    // hold with a slow 3% push-in
    const dir = [from.target[0] - from.pos[0], from.target[1] - from.pos[1], from.target[2] - from.pos[2]];
    to.pos = [from.pos[0] + dir[0] * 0.03, from.pos[1] + dir[1] * 0.03, from.pos[2] + dir[2] * 0.03];
  }
  const ease = c.ease ?? (c.to ? 'burst' : 'slow');
  let t: number;
  if (ease === 'burst') {
    // peak speed on the first frame, settles in ~10 frames, then a slow drift for the rest
    t = 0.88 * Easing.out(Easing.cubic)(Math.min(1, local / 10)) + 0.12 * Math.min(1, local / Math.max(1, dur));
  } else {
    t = Easing.inOut(Easing.sin)(Math.min(1, local / Math.max(1, dur)));
  }
  const pos = lerp3(from.pos, to.pos, t);
  const target = lerp3(from.target, to.target ?? from.target, t);
  const fov = (from.fov ?? 35) + ((to.fov ?? from.fov ?? 35) - (from.fov ?? 35)) * t;
  // subtle handheld drift
  pos[0] += Math.sin(local / 23) * 0.012;
  pos[1] += Math.sin(local / 31) * 0.008;
  if (c.shakeAt) {
    const sf = cueFrame(words, c.shakeAt, shot.startWord, FPS) - shot.startFrame;
    const age = local - sf;
    if (age >= 0 && age < 40) {
      const amp = 0.06 * (1 - age / 40);
      pos[0] += (rnd('shx' + local) - 0.5) * amp;
      pos[1] += (rnd('shy' + local) - 0.5) * amp;
    }
  }
  return {pos, target, fov, dutch: ((c.dutch ?? 0) * Math.PI) / 180};
}

const CameraRig: React.FC<{pos: V3; target: V3; fov: number; dutch: number}> = ({pos, target, fov, dutch}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(...pos);
    camera.fov = fov;
    camera.near = 0.05;
    camera.far = 250;
    camera.up.set(Math.sin(dutch), Math.cos(dutch), 0);
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
  });
  return null;
};

// ---------- billboard card ----------
const depthMats = new WeakMap<THREE.Texture, THREE.MeshDepthMaterial>();
const Card: React.FC<{tex: THREE.Texture; height: number; aspect: number; pos: V3; camPos: V3; tint: string; scale?: number; flip?: boolean; shadow?: boolean}> = ({tex, height, aspect, pos, camPos, tint, scale = 1, flip, shadow = true}) => {
  const g = useMemo(() => {
    const p = new THREE.PlaneGeometry(height * aspect, height);
    p.translate(0, height / 2, 0);
    return p;
  }, [height, aspect]);
  const m = useMemo(() => new THREE.MeshBasicMaterial({map: tex, alphaTest: 0.5, side: THREE.DoubleSide, color: tint}), [tex, tint]);
  let d = depthMats.get(tex);
  if (!d) {
    d = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5});
    depthMats.set(tex, d);
  }
  const ry = Math.atan2(camPos[0] - pos[0], camPos[2] - pos[2]); // Y-axis billboard only
  return <mesh geometry={g} material={m} customDepthMaterial={d} position={pos} rotation={[0, ry, 0]} scale={[flip ? -scale : scale, scale, scale]} castShadow={shadow} />;
};

// ---------- actors ----------
function activeCue<T>(cues: {f: number; v: T}[], frame: number, base: T): {v: T; f: number} {
  let cur = {v: base, f: -1};
  for (const c of cues) if (c.f <= frame) cur = {v: c.v, f: c.f};
  return cur;
}

const Actor: React.FC<{a: ActorSpec; story: Story; shot: Shot; words: Word[]; frame: number; camPos: V3; tint: string}> = ({a, story, shot, words, frame, camPos, tint}) => {
  const cues = (a.cues ?? []).map((c) => ({...c, f: cueFrame(words, c.at, shot.startWord, FPS)}));
  const face = activeCue(cues.filter((c) => c.face).map((c) => ({f: c.f, v: c.face as Face})), frame, (a.face ?? 'neutral') as Face).v;
  const pose = activeCue(cues.filter((c) => c.pose).map((c) => ({f: c.f, v: c.pose as Pose})), frame, (a.pose ?? 'idle') as Pose).v;
  const item = activeCue(cues.filter((c) => c.item).map((c) => ({f: c.f, v: c.item as Item})), frame, (a.item ?? 'none') as Item).v;
  const sprite = activeCue(cues.filter((c) => c.sprite).map((c) => ({f: c.f, v: c.sprite as SpriteKind})), frame, (null as unknown) as SpriteKind);

  // position (+ optional move with a little walk bob)
  let [x, z] = a.pos;
  let y = a.y ?? 0;
  if (a.move) {
    const mf = a.move.at ? cueFrame(words, a.move.at, shot.startWord, FPS) : shot.startFrame;
    const p = interpolate(frame, [mf, mf + (a.move.frames ?? 45)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad)});
    x = x + (a.move.to[0] - x) * p;
    z = z + (a.move.to[1] - z) * p;
    if (p > 0 && p < 1) y += Math.abs(Math.sin(frame * 0.6)) * 0.05;
  }
  // pop-in entrance
  let s = a.scale ?? 1;
  if (a.showAt) {
    const sf = cueFrame(words, a.showAt, shot.startWord, FPS);
    if (frame < sf) return null;
    s *= interpolate(frame, [sf, sf + 6], [0.2, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.back(2))});
  }

  let tex: THREE.Texture;
  let height: number;
  let aspect: number;
  if (a.card) {
    const spec = PROP_CARDS[a.card];
    tex = propTexture(a.card, a.label);
    height = spec.height;
    aspect = spec.w / spec.h;
  } else {
    const look = story.cast[a.id] as Look;
    if (!look) throw new Error(`Cast member "${a.id}" missing from story.cast`);
    tex = characterTexture(look, face, pose, item);
    height = 2.0;
    aspect = CW / CH;
  }
  const pos: V3 = [x, y, z];
  let spriteEl = null;
  if (sprite.v && !a.card) {
    const age = frame - sprite.f;
    if (age >= 0 && age < 50) {
      const sc = interpolate(age, [0, 5, 8, 42, 50], [0.1, 1.25, 1, 1, 0], {extrapolateRight: 'clamp'});
      const right = 0.5 * s;
      const dirX = camPos[2] - z;
      const dirZ = -(camPos[0] - x);
      const len = Math.hypot(dirX, dirZ) || 1;
      spriteEl = <Card tex={spriteTexture(sprite.v)} height={0.55} aspect={1} pos={[x + (dirX / len) * right, y + 1.72 * s, z + (dirZ / len) * right]} camPos={camPos} tint="#ffffff" scale={sc} shadow={false} />;
    }
  }
  return (
    <>
      <Card tex={tex} height={height} aspect={aspect} pos={pos} camPos={camPos} tint={tint} scale={s} flip={a.flip} />
      {spriteEl}
    </>
  );
};

// ---------- sparkles fx ----------
const Sparkles: React.FC<{center: V3; frame: number; camPos: V3; seed: string}> = ({center, frame, camPos, seed}) => {
  const els = [];
  for (let i = 0; i < 10; i++) {
    const tw = 0.5 + 0.5 * Math.sin(frame * 0.35 + i * 1.7);
    els.push(
      <Card key={i} tex={spriteTexture('sparkle')} height={0.35} aspect={1} shadow={false} tint="#ffffff" camPos={camPos} scale={0.3 + tw * 0.7}
        pos={[center[0] + rnd(seed + 'x' + i, -1.4, 1.4), center[1] + rnd(seed + 'y' + i, -0.6, 1.6), center[2] + rnd(seed + 'z' + i, -0.6, 0.6)]} />,
    );
  }
  return <>{els}</>;
};

export const Scene: React.FC<{shot: Shot; story: Story; words: Word[]}> = ({shot, story, words}) => {
  const local = useCurrentFrame();
  const frame = shot.startFrame + local;
  const dur = shot.endFrame - shot.startFrame;
  const cam = cameraAt(shot, local, dur, words);
  const light = (shot.light ?? 'golden') as LightName;
  const tint = LIGHTS[light].cardTint;
  return (
    <>
      <CameraRig {...cam} />
      <Lighting name={light} />
      <World name={shot.world ?? 'coast'} frame={frame} />
      {(shot.props ?? []).map((p, i) => (
        <Prop key={i} {...p} frame={frame} launchFrame={p.launchAt ? cueFrame(words, p.launchAt, 0, FPS) : undefined} growFrame={p.growAt ? cueFrame(words, p.growAt, shot.startWord, FPS) : undefined} />
      ))}
      {(shot.actors ?? []).map((a, i) => (
        <Actor key={i} a={a} story={story} shot={shot} words={words} frame={frame} camPos={cam.pos} tint={tint} />
      ))}
      {shot.sparkles && <Sparkles center={shot.sparkles} frame={frame} camPos={cam.pos} seed={'sp' + shot.index} />}
    </>
  );
};
