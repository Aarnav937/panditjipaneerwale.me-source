// Low-poly geometry + flat-shaded material factories (cached, deterministic).
import * as THREE from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {random} from 'remotion';

const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.Material>();

export function geo(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

export function mat(color: string, opts: {emissive?: boolean; opacity?: number; vertexColors?: boolean; side?: THREE.Side} = {}) {
  const key = JSON.stringify([color, opts]);
  let m = matCache.get(key);
  if (!m) {
    if (opts.emissive) {
      m = new THREE.MeshBasicMaterial({color, transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1, side: opts.side ?? THREE.FrontSide, fog: false});
    } else {
      m = new THREE.MeshStandardMaterial({
        color,
        flatShading: true,
        roughness: 0.92,
        metalness: 0,
        vertexColors: !!opts.vertexColors,
        transparent: opts.opacity !== undefined,
        opacity: opts.opacity ?? 1,
        side: opts.side ?? THREE.FrontSide,
      });
    }
    matCache.set(key, m);
  }
  return m;
}

/** Merge vertices then jitter, so facets move together (no cracks). */
export function jitter(g: THREE.BufferGeometry, amt: number, seed: string, axes: [number, number, number] = [1, 1, 1]) {
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const m = mergeVertices(g);
  const p = m.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(
      i,
      p.getX(i) + (random(`${seed}x${i}`) - 0.5) * amt * axes[0],
      p.getY(i) + (random(`${seed}y${i}`) - 0.5) * amt * axes[1],
      p.getZ(i) + (random(`${seed}z${i}`) - 0.5) * amt * axes[2],
    );
  }
  m.computeVertexNormals();
  return m;
}

export function prism(w: number, h: number, depth: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: false});
  g.translate(0, 0, -depth / 2);
  return g;
}

export const rnd = (seed: string | number, min = 0, max = 1) => min + random(String(seed)) * (max - min);
