// Worlds (fixed set dressing) + lighting presets.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {geo, jitter, mat, rnd} from './kit';
import {Prop, Stars} from './props';

export type LightName = 'noon' | 'golden' | 'dusk' | 'night' | 'interior' | 'space';

export interface LightPreset {
  sun: string; sunInt: number; sunDir: [number, number, number];
  hemiSky: string; hemiGround: string; hemiInt: number;
  fog?: [string, number, number];
  sky: [string, string];
  cardTint: string;
}

export const LIGHTS: Record<LightName, LightPreset> = {
  noon: {sun: '#fff4e0', sunInt: 2.6, sunDir: [4, 10, 5], hemiSky: '#cfe8ff', hemiGround: '#d9b98a', hemiInt: 1.25, fog: ['#d6ecf7', 18, 60], sky: ['#5fa8ea', '#dcf0fd'], cardTint: '#ffffff'},
  golden: {sun: '#ffd29a', sunInt: 2.8, sunDir: [-6, 5, 4], hemiSky: '#ffe2bd', hemiGround: '#a8784f', hemiInt: 1.1, fog: ['#f3c99c', 14, 50], sky: ['#e9875a', '#fcd9a6'], cardTint: '#fffaf3'},
  dusk: {sun: '#ff9f80', sunInt: 1.8, sunDir: [-8, 3, -2], hemiSky: '#b98ad0', hemiGround: '#4a3050', hemiInt: 1.0, fog: ['#b77494', 12, 45], sky: ['#40285f', '#e27f92'], cardTint: '#f2cfdc'},
  night: {sun: '#a8c0ff', sunInt: 1.1, sunDir: [4, 8, 3], hemiSky: '#4a64a8', hemiGround: '#1a1a30', hemiInt: 0.9, fog: ['#1c2b57', 10, 40], sky: ['#081129', '#25386f'], cardTint: '#a9b8ea'},
  interior: {sun: '#ffe2b0', sunInt: 2.0, sunDir: [-3, 6, 4], hemiSky: '#fff2dc', hemiGround: '#7a5a40', hemiInt: 1.3, sky: ['#3a2a20', '#5a4232'], cardTint: '#fff8ee'},
  space: {sun: '#ffffff', sunInt: 3.2, sunDir: [6, 3, 5], hemiSky: '#8899cc', hemiGround: '#111122', hemiInt: 0.5, sky: ['#02040c', '#0d1a3a'], cardTint: '#ffffff'},
};

function gradientTexture(top: string, bottom: string) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const Lighting: React.FC<{name: LightName}> = ({name}) => {
  const L = LIGHTS[name];
  const bg = useMemo(() => gradientTexture(L.sky[0], L.sky[1]), [L]);
  const d = L.sunDir;
  return (
    <>
      <primitive attach="background" object={bg} />
      {L.fog && <fog attach="fog" args={L.fog} />}
      <hemisphereLight args={[L.hemiSky, L.hemiGround, L.hemiInt]} />
      <directionalLight
        castShadow
        color={L.sun}
        intensity={L.sunInt}
        position={[d[0] * 2, d[1] * 2, d[2] * 2]}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={0.5}
        shadow-camera-far={80}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={5}
      />
      {name === 'interior' && <pointLight color="#ffd9a0" intensity={14} distance={12} position={[0, 3.2, 0]} />}
    </>
  );
};

// ---------- ground ----------
const Ground: React.FC<{color: string; seed: string; seaEdge?: number; size?: number}> = ({color, seed, seaEdge, size = 90}) => {
  const g = geo(`ground${seed}${seaEdge}`, () => {
    const p = new THREE.PlaneGeometry(size, size, 56, 56);
    p.rotateX(-Math.PI / 2);
    const j = jitter(p, 0.5, seed, [0.6, 0.35, 0.6]);
    const pos = j.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let y = pos.getY(i);
      if (Math.abs(x) < 3 && Math.abs(z) < 3) y *= 0.25; // keep the stage flat where actors stand
      if (seaEdge !== undefined && z < seaEdge) y -= (seaEdge - z) * 0.18;
      if (z > 14 || Math.abs(x) > 22) y += Math.sin(x * 0.3) * 1.2 + 1.2; // far dunes / hills
      pos.setY(i, y);
    }
    j.computeVertexNormals();
    return j;
  });
  return <mesh geometry={g} material={mat(color)} receiveShadow />;
};

const Sea: React.FC<{frame: number}> = ({frame}) => {
  const g = geo('sea', () => {
    const p = new THREE.PlaneGeometry(160, 70, 40, 18);
    p.rotateX(-Math.PI / 2);
    return jitter(p, 0.4, 'sea', [0.5, 0.35, 0.5]);
  });
  return <mesh geometry={g} material={mat('#2aa3c2')} position={[0, -0.25 + Math.sin(frame / 20) * 0.03, -44]} receiveShadow />;
};

// ---------- worlds ----------
export const World: React.FC<{name: string; frame: number}> = ({name, frame}) => {
  if (name === 'coast') {
    const palms: [number, number][] = [[-4.2, -3], [-6.5, -6], [5, -4.2], [7.2, -7.5], [-9, -1.5], [9.5, -2.2], [-3, -8.3], [3.6, -9], [12, -5], [-12, -6], [-7.5, 4], [8.2, 3.4], [-15, 2], [15, 0]];
    return (
      <group>
        <Ground color="#e8c08a" seed="coast" seaEdge={-9} />
        <Sea frame={frame} />
        {palms.map(([x, z], i) => <Prop key={i} kind="palm" pos={[x, 0, z]} frame={frame} seed={'pc' + i} />)}
        <Prop kind="hut" pos={[-6.2, 0, -1.4]} rot={25} frame={frame} />
        <Prop kind="hut" pos={[6.6, 0, -0.8]} rot={-30} frame={frame} />
        <Prop kind="hut" pos={[-10, 0, -4]} rot={10} frame={frame} />
        <Prop kind="boat" pos={[-2.2, 0, -10]} rot={10} frame={frame} />
        <Prop kind="boat" pos={[1.6, 0, -10.6]} rot={-8} color="#2f6f9f" frame={frame} />
        <Prop kind="boat" pos={[4.8, 0, -9.8]} rot={20} frame={frame} />
        {[[2.5, 2], [-2.8, 1.5], [3.5, -2.5], [-11, 3]].map(([x, z], i) => <Prop key={i} kind="rock" pos={[x, 0, z]} frame={frame} seed={'cr' + i} />)}
      </group>
    );
  }
  if (name === 'forest') {
    const trees: [number, number][] = [];
    for (let i = 0; i < 46; i++) {
      const x = rnd('fx' + i, -16, 16), z = rnd('fz' + i, -18, 4);
      if (Math.abs(x) < 3.2 && z > -4.5) continue; // keep a clearing for the actors
      trees.push([x, z]);
    }
    return (
      <group>
        <Ground color="#7fa34f" seed="forest" />
        {trees.map(([x, z], i) => <Prop key={i} kind="tree" pos={[x, 0, z]} scale={rnd('fs' + i, 1.1, 1.8)} color={rnd('fc' + i) > 0.5 ? '#3f7f33' : '#4f9d3a'} frame={frame} seed={'ft' + i} />)}
        {[[2.8, 1.6], [-2.9, 2.0]].map(([x, z], i) => <Prop key={'r' + i} kind="rock" pos={[x, 0, z]} frame={frame} seed={'fr' + i} />)}
      </group>
    );
  }
  if (name === 'river') {
    return (
      <group>
        <Ground color="#e3cf9e" seed="river" seaEdge={-6} />
        <Sea frame={frame} />
        {[[2.6, 1.8], [-3.2, 1.2], [5, -2.5]].map(([x, z], i) => <Prop key={i} kind="rock" pos={[x, 0, z]} color="#bfae8a" frame={frame} seed={'rr' + i} />)}
      </group>
    );
  }
  if (name === 'hills') {
    const m: [number, number, number][] = [[-7, -9, 3.2], [6, -10, 3.6], [0, -16, 4.5], [-13, -6, 3], [13, -7, 3.2], [-4, -20, 5], [9, -19, 4.6]];
    return (
      <group>
        <Ground color="#c9a46a" seed="hills" />
        {m.map(([x, z, sc], i) => <Prop key={i} kind="mountain" pos={[x, 0, z]} scale={sc} frame={frame} seed={'hm' + i} />)}
        {[[-5, -3], [5.5, -3.5], [-9, 1], [9, 0]].map(([x, z], i) => <Prop key={'t' + i} kind="tree" pos={[x, 0, z]} frame={frame} seed={'ht' + i} />)}
        <Prop kind="hut" pos={[-6.5, 0, -0.5]} rot={20} frame={frame} />
        {[[2.6, 2], [-2.6, 2.2]].map(([x, z], i) => <Prop key={'r' + i} kind="rock" pos={[x, 0, z]} frame={frame} seed={'hr' + i} />)}
      </group>
    );
  }
  if (name === 'village') {
    const trees: [number, number][] = [[-5, -4], [5.5, -5], [-8, -8], [8, -9], [-11, -2], [11, -3], [0, -12], [-4, -13], [6, -14], [-14, -9], [14, -8]];
    return (
      <group>
        <Ground color="#c9a46a" seed="village" />
        {[[-3, -18, '#9ccc65'], [5, -20, '#aed581'], [-10, -16, '#8bc34a'], [12, -17, '#c5e1a5']].map(([x, z, c], i) => (
          <mesh key={i} geometry={geo('field', () => { const p = new THREE.BoxGeometry(7, 0.1, 5); return p; })} material={mat(c as string)} position={[x as number, 0.05, z as number]} receiveShadow />
        ))}
        {trees.map(([x, z], i) => <Prop key={i} kind="tree" pos={[x, 0, z]} frame={frame} seed={'vt' + i} />)}
        <Prop kind="hut" pos={[-6.5, 0, -1]} rot={20} color="#e0b98c" frame={frame} />
        <Prop kind="hut" pos={[6.8, 0, -1.5]} rot={-25} frame={frame} />
        <Prop kind="hut" pos={[-3.5, 0, -7]} rot={5} frame={frame} />
        <Prop kind="hut" pos={[3.2, 0, -8]} rot={-10} color="#e7c9a0" frame={frame} />
        {[[2.6, 2], [-2.6, 2.2], [4, -3]].map(([x, z], i) => <Prop key={i} kind="rock" pos={[x, 0, z]} frame={frame} seed={'vr' + i} />)}
      </group>
    );
  }
  if (name === 'city' || name === 'station' || name === 'rooftop') {
    const houses = [];
    for (let i = 0; i < 16; i++) {
      const x = -24 + i * 3.1;
      if (name === 'city' && Math.abs(x) < 3) continue;
      houses.push(<Prop key={'b' + i} kind="house" pos={[x, name === 'rooftop' ? -6 : 0, -9 - rnd('hz' + i) * 3]} frame={frame} seed={'h' + i} />);
      houses.push(<Prop key={'f' + i} kind="house" pos={[x + 1.5, name === 'rooftop' ? -6 : 0, -16 - rnd('hz2' + i) * 3]} frame={frame} seed={'hf' + i} scale={1.3} />);
    }
    return (
      <group>
        {name === 'rooftop' ? (
          <>
            <mesh geometry={geo('roofslab', () => new THREE.BoxGeometry(14, 0.3, 10))} material={mat('#c9bfae')} position={[0, -0.15, -1]} receiveShadow />
            {[[-7, -1, 0.2, 10], [7, -1, 0.2, 10], [0, -6, 14, 0.2]].map(([x, z, w, d], i) => (
              <mesh key={i} geometry={geo(`parapet${w},${d}`, () => new THREE.BoxGeometry(w, 0.7, d))} material={mat('#e8dcc8')} position={[x, 0.35, z]} castShadow receiveShadow />
            ))}
            <mesh geometry={geo('cityfloor', () => new THREE.BoxGeometry(120, 0.2, 120))} material={mat('#8a8f96')} position={[0, -6.1, 0]} receiveShadow />
            <Prop kind="tree" pos={[-10, -6, -6]} frame={frame} seed="rt1" scale={1.6} />
            <Prop kind="tree" pos={[10, -6, -5]} frame={frame} seed="rt2" scale={1.6} />
          </>
        ) : (
          <>
            <mesh geometry={geo('street', () => new THREE.BoxGeometry(120, 0.1, 120))} material={mat('#9a958c')} position={[0, -0.05, 0]} receiveShadow />
            {name === 'station' && <Prop kind="platform" pos={[0, 0, -1.5]} frame={frame} />}
          </>
        )}
        {houses}
      </group>
    );
  }
  if (name === 'interior') {
    return (
      <group>
        <mesh geometry={geo('floor', () => jitter(new THREE.PlaneGeometry(14, 14, 10, 10).rotateX(-Math.PI / 2), 0.02, 'fl'))} material={mat('#a8723f')} receiveShadow />
        <mesh geometry={geo('wallback', () => new THREE.BoxGeometry(14, 6, 0.3))} material={mat('#f1e4c8')} position={[0, 3, -4.5]} receiveShadow />
        <mesh geometry={geo('wallside', () => new THREE.BoxGeometry(0.3, 6, 14))} material={mat('#ead9b8')} position={[-6, 3, 0]} receiveShadow />
        <mesh geometry={geo('wallside', () => new THREE.BoxGeometry(0.3, 6, 14))} material={mat('#ead9b8')} position={[6, 3, 0]} receiveShadow />
        {[-3.4, 0, 3.4].map((x) => (
          <group key={x}>
            <mesh geometry={geo('win', () => new THREE.PlaneGeometry(1.1, 1.8))} material={mat('#cfeaff', {emissive: true})} position={[x, 2.6, -4.34]} />
            <mesh geometry={geo('winarch', () => new THREE.CircleGeometry(0.55, 10, 0, Math.PI))} material={mat('#cfeaff', {emissive: true})} position={[x, 3.5, -4.34]} />
          </group>
        ))}
        {[-4.7, 4.7].map((x) => <mesh key={x} geometry={geo('pillar', () => new THREE.BoxGeometry(0.5, 6, 0.5))} material={mat('#dcc9a3')} position={[x, 3, -3]} castShadow />)}
      </group>
    );
  }
  if (name === 'space') {
    return <Stars />;
  }
  return null;
};
