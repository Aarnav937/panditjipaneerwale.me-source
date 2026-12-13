import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';

// 2.5D photo: a full-screen quad whose fragment shader shifts each pixel by
// offset * (depth - focus), with a few refinement steps so near objects occlude
// correctly, plus an optional depth-of-field blur. Depth maps come from
// scripts/depth.py (Depth Anything V2 Small). All motion is a pure function of
// the frame, so renders are deterministic.

const vert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const frag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uImg;
uniform sampler2D uDepth;
uniform vec2 uScale;   // visible fraction of the image (x, y)
uniform vec2 uCenter;  // crop centre, uv (y up)
uniform vec2 uOffset;  // parallax offset in uv
uniform float uFocus;
uniform float uDof;
uniform vec2 uTexel;

vec2 warp(vec2 iuv) {
  float d = texture2D(uDepth, iuv).r;
  vec2 p = iuv;
  for (int i = 0; i < 4; i++) {
    p = iuv - uOffset * (d - uFocus);
    d = texture2D(uDepth, p).r;
  }
  return iuv - uOffset * (d - uFocus);
}

void main() {
  vec2 iuv = uCenter + (vUv - 0.5) * uScale;
  vec2 p = warp(iuv);
  vec3 col = texture2D(uImg, p).rgb;
  if (uDof > 0.0) {
    float d = texture2D(uDepth, p).r;
    float r = uDof * abs(d - uFocus);
    vec3 acc = col; float n = 1.0;
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 2.39996;
      float rr = r * sqrt((float(i) + 0.5) / 12.0);
      vec2 q = p + vec2(cos(a), sin(a)) * rr * uTexel * 40.0;
      acc += texture2D(uImg, q).rgb; n += 1.0;
    }
    col = acc / n;
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

function useTextures(img: string, depth: string) {
  const [tex, setTex] = useState<[THREE.Texture, THREE.Texture] | null>(null);
  const [handle] = useState(() => delayRender(`depth photo ${img}`));
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    Promise.all([loader.loadAsync(staticFile(img)), loader.loadAsync(staticFile(depth))])
      .then(([a, b]) => {
        // no colour-space conversion: the raw shader passes sRGB values straight through
        for (const t of [a, b]) {
          t.minFilter = THREE.LinearFilter;
          t.magFilter = THREE.LinearFilter;
          t.generateMipmaps = false;
          t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        }
        setTex([a, b]);
        continueRender(handle);
      })
      .catch((e) => {
        console.error(e);
        continueRender(handle);
      });
  }, [img, depth, handle]);
  return tex;
}

export interface Cam {c: [number, number]; z: number; o: [number, number]}

const Quad: React.FC<{tex: [THREE.Texture, THREE.Texture]; cam: Cam; focus: number; dof: number; aspect: number}> = ({tex, cam, focus, dof, aspect}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: {
          uImg: {value: tex[0]},
          uDepth: {value: tex[1]},
          uScale: {value: new THREE.Vector2()},
          uCenter: {value: new THREE.Vector2()},
          uOffset: {value: new THREE.Vector2()},
          uFocus: {value: 0.5},
          uDof: {value: 0},
          uTexel: {value: new THREE.Vector2()},
        },
        depthTest: false,
        depthWrite: false,
      }),
    [tex],
  );
  const im = tex[0].image as {width: number; height: number};
  const imgAspect = im.width / im.height;
  // visible fraction of the image for "cover" at this zoom
  const sx = Math.min(1, aspect / imgAspect) / cam.z;
  const sy = Math.min(1, imgAspect / aspect) / cam.z;
  const m = Math.abs(cam.o[0]) * 0.6;
  const n = Math.abs(cam.o[1]) * 0.6;
  const cx = Math.min(1 - sx / 2 - m, Math.max(sx / 2 + m, cam.c[0]));
  const cy = Math.min(1 - sy / 2 - n, Math.max(sy / 2 + n, cam.c[1]));
  mat.uniforms.uScale.value.set(sx, sy);
  mat.uniforms.uCenter.value.set(cx, 1 - cy);
  mat.uniforms.uOffset.value.set(cam.o[0], -cam.o[1]);
  mat.uniforms.uFocus.value = focus;
  mat.uniforms.uDof.value = dof;
  mat.uniforms.uTexel.value.set(1 / im.width, 1 / im.height);
  return (
    <mesh frustumCulled={false} material={mat}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
};

export const DepthPhoto: React.FC<{
  img: string;
  depth: string;
  cam: Cam;
  focus: number;
  dof: number;
  fit: 'cover' | 'contain';
  bg?: string;
  top: number;
}> = ({img, depth, cam, focus, dof, fit, bg, top}) => {
  const {width, height} = useVideoConfig();
  useCurrentFrame();
  const tex = useTextures(img, depth);
  if (fit === 'contain') {
    // photo as a framed panel across the width, over a blurred copy of itself
    const im = tex?.[0].image as {width: number; height: number} | undefined;
    const ph = im ? Math.round(width / (im.width / im.height)) : Math.round(width * 0.6);
    const pw = width;
    return (
      <AbsoluteFill style={{backgroundColor: '#140806'}}>
        {bg ? <Img src={staticFile(bg)} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85}} /> : null}
        <div style={{position: 'absolute', left: 0, top: height * top - ph / 2, width: pw, height: ph, boxShadow: '0 30px 80px rgba(0,0,0,0.55)'}}>
          {tex ? (
            <ThreeCanvas width={pw} height={ph} flat linear={false} gl={{antialias: false, preserveDrawingBuffer: true}} orthographic camera={{position: [0, 0, 1]}}>
              <Quad tex={tex} cam={cam} focus={focus} dof={dof} aspect={pw / ph} />
            </ThreeCanvas>
          ) : null}
        </div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{backgroundColor: '#140806'}}>
      {tex ? (
        <ThreeCanvas width={width} height={height} flat linear={false} gl={{antialias: false, preserveDrawingBuffer: true}} orthographic camera={{position: [0, 0, 1]}}>
          <Quad tex={tex} cam={cam} focus={focus} dof={dof} aspect={width / height} />
        </ThreeCanvas>
      ) : null}
    </AbsoluteFill>
  );
};
