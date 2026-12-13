// 3D low-poly props. Everything is a pure function of `frame` (no useFrame, no Math.random).
import React from 'react';
import * as THREE from 'three';
import {geo, jitter, mat, prism, rnd} from './kit';

type V3 = [number, number, number];
export interface PropSpec {
  kind: string;
  pos?: V3;
  rot?: number; // degrees around Y
  scale?: number;
  color?: string;
  launchFrame?: number; // rocket
  frame: number;
  seed?: string;
  label?: string;
  speed?: number;
  growFrame?: number; // scale in from 0 at this (global) frame
}

const box = (w: number, h: number, d: number) => geo(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const cyl = (rt: number, rb: number, h: number, seg = 7) => geo(`cyl${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
const cone = (r: number, h: number, seg = 6) => geo(`cone${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg));
const ico = (r: number, d = 0) => geo(`ico${r},${d}`, () => new THREE.IcosahedronGeometry(r, d));

const M: React.FC<{g: THREE.BufferGeometry; c: string; p?: V3; r?: V3; s?: V3 | number; shadow?: boolean; emissive?: boolean}> = ({g, c, p, r, s, shadow = true, emissive}) => (
  <mesh geometry={g} material={mat(c, {emissive})} position={p} rotation={r} scale={s as any} castShadow={shadow} receiveShadow />
);

export const Palm: React.FC<{seed: string}> = ({seed}) => {
  const h = rnd(seed + 'h', 2.6, 3.6);
  const lean = rnd(seed + 'l', -0.25, 0.25);
  const segs = 6;
  const parts = [];
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    parts.push(<M key={i} g={cyl(0.075, 0.095, h / segs + 0.02, 6)} c={i % 2 ? '#8a6240' : '#9b7049'} p={[lean * t * t * h, (i + 0.5) * (h / segs), 0]} r={[0, 0, -lean * t * 1.2]} />);
  }
  const top: V3 = [lean * h, h, 0];
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rnd(seed + i, 0, 0.5);
    leaves.push(
      <group key={i} position={top} rotation={[0, a, 0]}>
        <M g={geo('leaf', () => { const g = new THREE.ConeGeometry(0.16, 1.5, 3); g.rotateZ(Math.PI / 2); g.translate(0.75, 0, 0); g.scale(1, 0.25, 1); return g; })} c={i % 2 ? '#3f9b45' : '#4fb04f'} r={[0, 0, -0.55]} />
      </group>,
    );
  }
  return <group>{parts}{leaves}<M g={ico(0.13)} c="#6d4c2f" p={[top[0], top[1] - 0.08, 0]} /></group>;
};

export const Tree: React.FC<{seed: string; color?: string}> = ({seed, color}) => {
  const h = rnd(seed + 'h', 0.8, 1.4);
  const g = geo('treetop' + seed, () => jitter(new THREE.IcosahedronGeometry(0.9, 0), 0.35, seed));
  return (
    <group>
      <M g={cyl(0.1, 0.14, h)} c="#7a5234" p={[0, h / 2, 0]} />
      <M g={g} c={color ?? (rnd(seed + 'c') > 0.5 ? '#4f9d3a' : '#5fae45')} p={[0, h + 0.6, 0]} s={[1, rnd(seed + 's', 0.9, 1.3), 1]} />
    </group>
  );
};

export const Hut: React.FC<{color?: string}> = ({color}) => (
  <group>
    <M g={box(1.6, 1.1, 1.4)} c={color ?? '#d2ab80'} p={[0, 0.55, 0]} />
    <M g={geo('hutroof', () => { const g = new THREE.ConeGeometry(1.45, 1.0, 4); g.rotateY(Math.PI / 4); g.scale(1.1, 1, 1); return g; })} c="#b8893f" p={[0, 1.6, 0]} />
    <M g={box(0.4, 0.7, 0.05)} c="#4e342e" p={[0, 0.35, 0.71]} shadow={false} />
  </group>
);

export const House: React.FC<{seed: string; floors?: number; color?: string}> = ({seed, floors, color}) => {
  const f = floors ?? Math.round(rnd(seed + 'f', 2, 5));
  const w = rnd(seed + 'w', 1.6, 2.4);
  const cols = ['#f2c6a0', '#c9e4de', '#f6e7a1', '#e7b7c8', '#b9d3ee', '#f0d9b5'];
  const c = color ?? cols[Math.floor(rnd(seed + 'c') * cols.length)];
  const h = f * 0.9;
  const wins = [];
  for (let i = 0; i < f; i++) for (let j = 0; j < 2; j++) wins.push(<M key={`${i}-${j}`} g={box(0.34, 0.42, 0.04)} c="#37474f" p={[(j - 0.5) * w * 0.5, 0.5 + i * 0.9, 0.81]} shadow={false} />);
  return (
    <group>
      <M g={box(w, h, 1.6)} c={c} p={[0, h / 2, 0]} />
      <M g={box(w + 0.15, 0.12, 1.75)} c="#8d6e63" p={[0, h + 0.06, 0]} />
      {wins}
    </group>
  );
};

export const Church: React.FC = () => (
  <group>
    <M g={box(3.2, 2.4, 5)} c="#f3ead8" p={[0, 1.2, -2.6]} />
    <M g={prism(3.6, 1.4, 5.3)} c="#c0603a" p={[0, 2.4, -2.6]} />
    <M g={box(3.3, 2.6, 0.3)} c="#fbf5e8" p={[0, 1.3, 0]} />
    <M g={prism(3.3, 1.3, 0.3)} c="#fbf5e8" p={[0, 2.6, 0]} />
    <M g={box(1.1, 4.4, 1.0)} c="#fbf5e8" p={[0, 2.2, 0.25]} />
    <M g={geo('spire', () => { const g = new THREE.ConeGeometry(0.8, 1.1, 4); g.rotateY(Math.PI / 4); return g; })} c="#c0603a" p={[0, 4.95, 0.25]} />
    <M g={box(0.08, 0.7, 0.08)} c="#d4a017" p={[0, 5.8, 0.25]} />
    <M g={box(0.4, 0.08, 0.08)} c="#d4a017" p={[0, 5.9, 0.25]} />
    <M g={box(0.7, 1.2, 0.06)} c="#5d4037" p={[0, 0.6, 0.78]} shadow={false} />
    <M g={box(0.36, 0.5, 0.06)} c="#7fb3d5" p={[0, 3.2, 0.78]} shadow={false} />
    {[-1.1, 1.1].map((x) => <M key={x} g={box(0.4, 0.8, 0.06)} c="#7fb3d5" p={[x, 1.5, 0.17]} shadow={false} />)}
  </group>
);

export const Boat: React.FC<{color?: string}> = ({color}) => (
  <group>
    <M g={geo('boat', () => { const g = new THREE.OctahedronGeometry(1, 0); g.scale(1.4, 0.3, 0.4); return g; })} c={color ?? '#8d5a3b'} p={[0, 0.12, 0]} />
    <M g={box(0.05, 1.2, 0.05)} c="#6d4c41" p={[0, 0.7, 0]} />
  </group>
);

export const Rock: React.FC<{seed: string; color?: string}> = ({seed, color}) => (
  <M g={geo('rock' + seed, () => jitter(new THREE.IcosahedronGeometry(0.5, 0), 0.35, seed))} c={color ?? '#9a8f80'} p={[0, 0.2, 0]} s={[rnd(seed + 'a', 0.6, 1.4), rnd(seed + 'b', 0.4, 0.9), rnd(seed + 'c', 0.6, 1.3)]} />
);

export const Rocket: React.FC<{frame: number; launchFrame?: number; seed?: string}> = ({frame, launchFrame}) => {
  const t = launchFrame !== undefined ? Math.max(0, frame - launchFrame) : 0;
  const rise = launchFrame !== undefined && frame >= launchFrame ? 0.5 * 0.014 * t * t : 0;
  const flicker = 0.8 + 0.4 * rnd('fl' + frame);
  const puffs = [];
  if (launchFrame !== undefined && frame >= launchFrame) {
    for (let s = launchFrame; s <= frame && puffs.length < 90; s += 2) {
      const age = frame - s;
      if (age > 90) continue;
      const ts = s - launchFrame;
      const y = 0.5 * 0.014 * ts * ts;
      const r = 0.18 + age * 0.025;
      const op = Math.max(0, 1 - age / 90);
      puffs.push(
        <mesh key={s} geometry={ico(1, 1)} material={smokeMat(Math.round(op * 10) / 10)} position={[rnd('px' + s, -0.25, 0.25) + (ts < 6 ? rnd('gx' + s, -1, 1) * age * 0.03 : 0), y + 0.1, rnd('pz' + s, -0.25, 0.25)]} scale={r} />,
      );
    }
  }
  return (
    <group>
      <group position={[0, rise, 0]}>
        <M g={cyl(0.1, 0.1, 1.5, 10)} c="#f2f2f2" p={[0, 0.95, 0]} />
        <M g={cyl(0.102, 0.102, 0.15, 10)} c="#d84315" p={[0, 1.55, 0]} />
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
            <M g={box(0.02, 0.4, 0.28)} c="#455a64" p={[0, 0.4, 0.2]} />
          </group>
        ))}
        <M g={cyl(0.07, 0.07, 1.1, 10)} c="#f2f2f2" p={[0, 2.25, 0]} />
        <M g={cone(0.07, 0.38, 10)} c="#d84315" p={[0, 2.99, 0]} />
        {launchFrame !== undefined && frame >= launchFrame && (
          <mesh geometry={cone(0.09, 0.7, 8)} material={mat('#ffb300', {emissive: true})} position={[0, -0.1, 0]} rotation={[Math.PI, 0, 0]} scale={[1, flicker, 1]} />
        )}
      </group>
      {puffs}
    </group>
  );
};
const smokeMats = new Map<number, THREE.Material>();
function smokeMat(op: number) {
  let m = smokeMats.get(op);
  if (!m) {
    m = new THREE.MeshStandardMaterial({color: '#f3efe8', flatShading: true, transparent: true, opacity: op, depthWrite: false, roughness: 1});
    smokeMats.set(op, m);
  }
  return m;
}

export const Launcher: React.FC = () => (
  <group>
    <M g={box(1.4, 0.2, 1.4)} c="#8d8d8d" p={[0, 0.1, 0]} />
    <M g={box(0.08, 3.4, 0.08)} c="#607d8b" p={[0.2, 1.8, 0]} />
    {[0, 1, 2].map((i) => (
      <group key={i} rotation={[0, (i * Math.PI * 2) / 3, 0]}>
        <M g={cyl(0.03, 0.03, 1.6, 5)} c="#546e7a" p={[0.5, 0.8, 0]} r={[0, 0, 0.35]} />
      </group>
    ))}
  </group>
);

export const Earth: React.FC = () => {
  const g = geo('earth', () => {
    const e = new THREE.IcosahedronGeometry(1, 3);
    const p = e.attributes.position;
    const colors: number[] = [];
    const land = new THREE.Color('#6cbf4f');
    const sea = new THREE.Color('#2f7fd1');
    const ice = new THREE.Color('#f5f9ff');
    for (let i = 0; i < p.count; i += 3) {
      const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
      const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      const cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      const n = Math.sin(cx * 4.1 + 1.3) + Math.sin(cy * 3.3 + cz * 2.7) + Math.sin(cz * 5.2 - cx * 1.7);
      const c = Math.abs(cy) > 0.86 ? ice : n > 0.6 ? land : sea;
      for (let k = 0; k < 3; k++) colors.push(c.r, c.g, c.b);
    }
    e.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return e;
  });
  return <mesh geometry={g} material={mat('#ffffff', {vertexColors: true})} />;
};

export const Moon: React.FC<{color?: string; crater?: string}> = ({color = '#c7c7c7', crater = '#9e9e9e'}) => {
  const g = geo('moon', () => jitter(new THREE.IcosahedronGeometry(1, 2), 0.06, 'moon'));
  return (
    <group>
      <mesh geometry={g} material={mat(color)} receiveShadow />
      {[[0.3, 0.9, 0.2, 0.18], [-0.5, 0.75, 0.3, 0.14], [0.6, 0.5, -0.5, 0.2], [-0.2, 0.6, 0.75, 0.12]].map(([x, y, z, r], i) => {
        const v = new THREE.Vector3(x, y, z).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
        return <mesh key={i} geometry={cyl(r, r * 0.8, 0.04, 8)} material={mat(crater)} position={v.multiplyScalar(0.99).toArray()} quaternion={q} />;
      })}
    </group>
  );
};

export const Lander: React.FC = () => (
  <group>
    <M g={box(0.5, 0.4, 0.5)} c="#f2b134" p={[0, 0.45, 0]} />
    <M g={box(0.3, 0.2, 0.3)} c="#d9d9d9" p={[0, 0.75, 0]} />
    {[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z], i) => (
      <M key={i} g={cyl(0.02, 0.02, 0.5, 5)} c="#9e9e9e" p={[x * 0.3, 0.2, z * 0.3]} r={[z * 0.4, 0, -x * 0.4]} />
    ))}
    <M g={cone(0.12, 0.08, 8)} c="#eeeeee" p={[0.15, 0.95, 0]} r={[0, 0, 0.6]} />
  </group>
);

export const Stars: React.FC = () => {
  const g = geo('stars', () => {
    const pts: number[] = [];
    for (let i = 0; i < 500; i++) {
      const u = rnd('su' + i) * 2 - 1;
      const th = rnd('st' + i) * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      pts.push(Math.cos(th) * r * 90, u * 90, Math.sin(th) * r * 90);
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return b;
  });
  return <points geometry={g} material={pointsMat} />;
};
const pointsMat = new THREE.PointsMaterial({color: '#ffffff', size: 0.5, sizeAttenuation: true, fog: false});

export const Table: React.FC<{w?: number; d?: number; color?: string}> = ({w = 1.8, d = 0.9, color = '#8d5a3b'}) => (
  <group>
    <M g={box(w, 0.08, d)} c={color} p={[0, 0.78, 0]} />
    {[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z], i) => <M key={i} g={box(0.07, 0.78, 0.07)} c="#5d3a22" p={[(x * w) / 2.3, 0.39, (z * d) / 2.4]} />)}
  </group>
);

export const Radio: React.FC = () => (
  <group>
    <M g={box(0.6, 0.35, 0.35)} c="#37474f" p={[0, 0.18, 0]} />
    {[-0.15, 0, 0.15].map((x) => <M key={x} g={cyl(0.04, 0.04, 0.04, 8)} c="#ffca28" p={[x, 0.2, 0.18]} r={[Math.PI / 2, 0, 0]} />)}
    <M g={box(0.02, 0.5, 0.02)} c="#90a4ae" p={[0.25, 0.6, 0]} />
  </group>
);

export const Pew: React.FC = () => (
  <group>
    <M g={box(2.2, 0.08, 0.45)} c="#7b4b2a" p={[0, 0.45, 0]} />
    <M g={box(2.2, 0.5, 0.06)} c="#6a3f22" p={[0, 0.7, -0.22]} />
    {[-1, 1].map((x) => <M key={x} g={box(0.06, 0.45, 0.45)} c="#5d3a22" p={[x * 1.05, 0.22, 0]} />)}
  </group>
);

export const MilkCan: React.FC = () => (
  <group>
    <M g={cyl(0.18, 0.2, 0.55, 9)} c="#cfd8dc" p={[0, 0.28, 0]} />
    <M g={cyl(0.1, 0.18, 0.14, 9)} c="#b0bec5" p={[0, 0.62, 0]} />
    <M g={cyl(0.11, 0.11, 0.06, 9)} c="#90a4ae" p={[0, 0.72, 0]} />
  </group>
);

export const Tiffin: React.FC<{color?: string}> = ({color = '#e53935'}) => (
  <group>
    {[0, 1, 2].map((i) => <M key={i} g={cyl(0.12, 0.12, 0.12, 10)} c="#cfd8dc" p={[0, 0.07 + i * 0.13, 0]} />)}
    <M g={box(0.02, 0.2, 0.02)} c="#90a4ae" p={[0, 0.5, 0]} />
    <M g={cyl(0.04, 0.04, 0.02, 8)} c={color} p={[0, 0.25, 0.12]} r={[Math.PI / 2, 0, 0]} shadow={false} />
  </group>
);

export const Train: React.FC<{frame: number; speed?: number; cars?: number}> = ({frame, speed = 0, cars = 3}) => {
  const x = frame * speed;
  return (
    <group position={[x, 0, 0]}>
      {Array.from({length: cars}).map((_, i) => (
        <group key={i} position={[i * -4.3, 0, 0]}>
          <M g={box(4.1, 1.8, 1.6)} c={i === 0 ? '#c62828' : '#d84343'} p={[0, 1.25, 0]} />
          <M g={box(4.12, 0.4, 1.62)} c="#fbc02d" p={[0, 1.55, 0]} />
          <M g={box(4.0, 0.12, 1.5)} c="#9e9e9e" p={[0, 2.2, 0]} />
          {[-1.4, -0.5, 0.4, 1.3].map((wx) => <M key={wx} g={box(0.5, 0.5, 0.04)} c="#263238" p={[wx, 1.45, 0.81]} shadow={false} />)}
          <M g={box(0.7, 1.2, 0.04)} c="#212121" p={[1.75, 1.05, 0.81]} shadow={false} />
          {[-1.5, 1.5].map((wx) => <M key={wx} g={cyl(0.25, 0.25, 1.4, 10)} c="#424242" p={[wx, 0.3, 0]} r={[Math.PI / 2, 0, 0]} />)}
        </group>
      ))}
    </group>
  );
};

export const Platform: React.FC = () => (
  <group>
    <M g={box(30, 0.6, 3)} c="#bdb3a4" p={[0, 0.3, 2.6]} />
    <M g={box(30, 0.05, 0.3)} c="#f9a825" p={[0, 0.62, 1.25]} shadow={false} />
    {[-9, -3, 3, 9].map((x) => (
      <group key={x}>
        <M g={box(0.2, 3.2, 0.2)} c="#455a64" p={[x, 2.2, 3.6]} />
      </group>
    ))}
    <M g={box(30, 0.15, 2.4)} c="#607d8b" p={[0, 3.85, 3.2]} />
    {[-0.75, 0.75].map((z) => <M key={z} g={box(40, 0.08, 0.1)} c="#78909c" p={[0, 0.06, z]} shadow={false} />)}
  </group>
);

export const Factory: React.FC = () => (
  <group>
    <M g={box(5, 2.4, 3)} c="#e0e0e0" p={[0, 1.2, 0]} />
    {[-1.6, 0, 1.6].map((x) => <M key={x} g={prism(1.6, 0.8, 3.1)} c="#90a4ae" p={[x, 2.4, 0]} />)}
    <M g={cyl(0.3, 0.38, 3.4, 8)} c="#b0bec5" p={[2.0, 3.0, -0.8]} />
    <M g={box(1.0, 1.4, 0.06)} c="#546e7a" p={[0, 0.7, 1.52]} shadow={false} />
  </group>
);

export const Computer: React.FC = () => (
  <group>
    <M g={box(1.4, 1.9, 0.8)} c="#cfd8dc" p={[0, 0.95, 0]} />
    {[0.5, 1.0].map((y) => (
      <group key={y}>
        <M g={cyl(0.22, 0.22, 0.05, 10)} c="#37474f" p={[-0.33, y + 0.35, 0.42]} r={[Math.PI / 2, 0, 0]} />
        <M g={cyl(0.22, 0.22, 0.05, 10)} c="#37474f" p={[0.33, y + 0.35, 0.42]} r={[Math.PI / 2, 0, 0]} />
      </group>
    ))}
    {[-0.4, -0.2, 0, 0.2, 0.4].map((x, i) => <M key={x} g={box(0.08, 0.08, 0.03)} c={i % 2 ? '#ef5350' : '#66bb6a'} p={[x, 0.45, 0.41]} shadow={false} emissive />)}
  </group>
);

export const Papads: React.FC<{seed?: string; n?: number}> = ({seed = 'pp', n = 18}) => (
  <group>
    <M g={box(3.0, 0.05, 1.6)} c="#efe6cf" p={[0, 0.03, 0]} />
    {Array.from({length: n}).map((_, i) => (
      <M key={i} g={cyl(0.16, 0.16, 0.015, 10)} c="#f3d27a" p={[((i % 6) - 2.5) * 0.48 + rnd(seed + i, -0.05, 0.05), 0.07, (Math.floor(i / 6) - 1) * 0.48]} />
    ))}
  </group>
);

export const Orbiter: React.FC<{frame: number}> = ({frame}) => (
  <group rotation={[0.2, 0.35 + Math.sin(frame / 40) * 0.15, 0.1]}>
    <M g={box(0.5, 0.5, 0.5)} c="#e8b923" />
    <M g={box(0.9, 0.42, 0.03)} c="#1e4fa3" p={[0.75, 0, 0]} />
    <M g={box(0.9, 0.42, 0.03)} c="#1e4fa3" p={[-0.75, 0, 0]} />
    <M g={cyl(0.32, 0.06, 0.12, 10)} c="#f5f5f5" p={[0, 0.34, 0]} />
    <M g={cyl(0.02, 0.02, 0.3, 5)} c="#9e9e9e" p={[0, 0.5, 0]} />
  </group>
);

export const Mountain: React.FC<{seed: string; color?: string}> = ({seed, color = '#8d7b68'}) => {
  const g = geo('mtn' + seed, () => {
    const b = new THREE.IcosahedronGeometry(1, 1);
    b.scale(1.6, 1.1, 1.2);
    const j = jitter(b, 0.28, seed);
    const pos = j.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, Math.max(-0.2, pos.getY(i)));
    j.computeVertexNormals();
    return j;
  });
  return <mesh geometry={g} material={mat(color)} position={[0, 0.9, 0]} castShadow receiveShadow />;
};

export const Crate: React.FC = () => <M g={box(0.6, 0.45, 0.45)} c="#a1683a" p={[0, 0.23, 0]} />;

export const Prop: React.FC<PropSpec> = (p) => {
  const k = p.kind;
  const seed = p.seed ?? k + (p.pos ?? []).join(',');
  let el: React.ReactNode = null;
  if (k === 'palm') el = <Palm seed={seed} />;
  else if (k === 'tree') el = <Tree seed={seed} color={p.color} />;
  else if (k === 'hut') el = <Hut color={p.color} />;
  else if (k === 'house') el = <House seed={seed} color={p.color} />;
  else if (k === 'church') el = <Church />;
  else if (k === 'boat') el = <Boat color={p.color} />;
  else if (k === 'rock') el = <Rock seed={seed} color={p.color} />;
  else if (k === 'rocket') el = <Rocket frame={p.frame} launchFrame={p.launchFrame} />;
  else if (k === 'launcher') el = <Launcher />;
  else if (k === 'earth') el = <Earth />;
  else if (k === 'moon') el = <Moon />;
  else if (k === 'mars') el = <Moon color={p.color ?? '#c8552b'} crater="#9a3d1c" />;
  else if (k === 'orbiter') el = <Orbiter frame={p.frame} />;
  else if (k === 'mountain') el = <Mountain seed={seed} color={p.color} />;
  else if (k === 'lander') el = <Lander />;
  else if (k === 'table') el = <Table />;
  else if (k === 'radio') el = <Radio />;
  else if (k === 'pew') el = <Pew />;
  else if (k === 'milkcan') el = <MilkCan />;
  else if (k === 'tiffin') el = <Tiffin color={p.color} />;
  else if (k === 'train') el = <Train frame={p.frame} speed={p.speed} />;
  else if (k === 'platform') el = <Platform />;
  else if (k === 'factory') el = <Factory />;
  else if (k === 'computer') el = <Computer />;
  else if (k === 'papads') el = <Papads seed={seed} />;
  else if (k === 'crate') el = <Crate />;
  else throw new Error(`Unknown prop kind "${k}"`);
  let grow = 1;
  if (p.growFrame !== undefined) {
    const t = Math.min(1, Math.max(0, (p.frame - p.growFrame) / 12));
    grow = t <= 0 ? 0.0001 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2); // easeOutBack
  }
  return (
    <group position={p.pos} rotation={[0, ((p.rot ?? 0) * Math.PI) / 180, 0]} scale={(p.scale ?? 1) * grow}>
      {el}
    </group>
  );
};
