// Flat 2D bean-head characters, props and sprites, drawn with Canvas 2D (synchronous, deterministic).
import * as THREE from 'three';

export type Face =
  | 'neutral' | 'smile' | 'grin' | 'angry' | 'shocked' | 'sad' | 'smug'
  | 'focused' | 'laugh' | 'shout' | 'worried';
export type Pose =
  | 'idle' | 'point' | 'raise' | 'cheer' | 'carry' | 'salute' | 'hips'
  | 'think' | 'shrug' | 'arms_crossed' | 'hold' | 'write';
export type Item = 'none' | 'nosecone' | 'tiffin' | 'milkcan' | 'papad' | 'chalk' | 'book' | 'pad' | 'cards' | 'rollingpin' | 'hammer' | 'sapling' | 'dropper' | 'ballot';

export interface Look {
  skin?: string;
  hair?: 'swept' | 'side' | 'bun' | 'short' | 'bald_tufts' | 'none' | 'long';
  hairColor?: string;
  hat?: 'none' | 'gamcha' | 'zucchetto' | 'topi' | 'cap';
  hatColor?: string;
  mustache?: boolean;
  glasses?: boolean;
  bindi?: boolean;
  outfit: 'shirt' | 'kurta' | 'lungi' | 'saree' | 'robe' | 'suit';
  top: string;
  bottom: string;
  accent?: string;
  tie?: string;
}

export const CW = 640;
export const CH = 1080;
const OY = 120;
const HX = 320;
const HY = 230;
const R = 175;
const INK = '#141414';

const cache = new Map<string, THREE.CanvasTexture>();

export function makeTexture(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  cache.set(key, t);
  return t;
}

export function characterTexture(look: Look, face: Face, pose: Pose, item: Item = 'none') {
  return makeTexture(JSON.stringify(['c', look, face, pose, item]), CW, CH, (ctx) => drawCharacter(ctx, look, face, pose, item));
}

// ---------- helpers ----------
type P = [number, number];
function path(ctx: CanvasRenderingContext2D, pts: P[], close = false) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
}
function stroke(ctx: CanvasRenderingContext2D, w: number, color = INK) {
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.stroke();
}
function fillStroke(ctx: CanvasRenderingContext2D, fill: string, w = 7) {
  ctx.fillStyle = fill;
  ctx.fill();
  stroke(ctx, w);
}
function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}
function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function shade(hex: string, k: number) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return '#' + c.getHexString();
}

// ---------- arms ----------
const SL: P = [238, 440];
const SR: P = [402, 440];
function armsFor(pose: Pose): {L: P[]; R: P[]} {
  const idleL: P[] = [SL, [214, 545], [208, 640]];
  const idleR: P[] = [SR, [426, 545], [432, 640]];
  switch (pose) {
    case 'point': return {L: idleL, R: [SR, [500, 445], [592, 420]]};
    case 'raise': return {L: idleL, R: [SR, [482, 360], [505, 250]]};
    case 'cheer': return {L: [SL, [160, 340], [128, 228]], R: [SR, [480, 340], [512, 228]]};
    case 'carry': return {L: [SL, [150, 300], [218, 70]], R: [SR, [490, 300], [422, 70]]};
    case 'salute': return {L: idleL, R: [SR, [478, 330], [418, 150]]};
    case 'hips': return {L: [SL, [165, 520], [228, 610]], R: [SR, [475, 520], [412, 610]]};
    case 'think': return {L: idleL, R: [SR, [446, 545], [345, 392]]};
    case 'shrug': return {L: [SL, [172, 510], [126, 428]], R: [SR, [468, 510], [514, 428]]};
    case 'arms_crossed': return {L: [SL, [224, 545], [380, 520]], R: [SR, [416, 545], [262, 548]]};
    case 'hold': return {L: [SL, [188, 540], [150, 602]], R: [SR, [452, 540], [490, 602]]};
    case 'write': return {L: idleL, R: [SR, [500, 470], [560, 380]]};
    default: return {L: idleL, R: idleR};
  }
}

function drawArm(ctx: CanvasRenderingContext2D, pts: P[]) {
  path(ctx, pts);
  stroke(ctx, 15);
}
function drawHand(ctx: CanvasRenderingContext2D, p: P) {
  circle(ctx, p[0], p[1], 25);
  fillStroke(ctx, '#ffffff', 6);
}

// ---------- body ----------
function drawLegs(ctx: CanvasRenderingContext2D, top: number, show = true) {
  if (show) {
    path(ctx, [[292, top], [285, 884]]);
    stroke(ctx, 15);
    path(ctx, [[348, top], [355, 884]]);
    stroke(ctx, 15);
  }
  ellipse(ctx, 272, 893, 36, 17);
  ctx.fillStyle = INK;
  ctx.fill();
  ellipse(ctx, 368, 893, 36, 17);
  ctx.fill();
}

function checks(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, step = 26, w = 6) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  for (let x = x0 + step / 2; x < x1; x += step) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); }
  for (let y = y0 + step / 2; y < y1; y += step) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
  ctx.restore();
}

function drawBody(ctx: CanvasRenderingContext2D, look: Look) {
  const {outfit, top, bottom} = look;
  const accent = look.accent ?? '#ffffff';
  if (outfit === 'saree') {
    drawLegs(ctx, 880, false);
    path(ctx, [[228, 585], [412, 585], [442, 884], [198, 884]], true);
    fillStroke(ctx, bottom);
    path(ctx, [[205, 852], [436, 852], [442, 884], [198, 884]], true);
    fillStroke(ctx, accent, 5);
    roundRect(ctx, 226, 398, 188, 205, 34);
    fillStroke(ctx, top);
    path(ctx, [[238, 402], [306, 402], [416, 610], [440, 884], [392, 884], [372, 640]], true);
    fillStroke(ctx, accent, 6);
    return;
  }
  if (outfit === 'robe') {
    drawLegs(ctx, 880, false);
    path(ctx, [[228, 400], [412, 400], [444, 884], [196, 884]], true);
    fillStroke(ctx, top);
    path(ctx, [[320, 410], [320, 860]]);
    stroke(ctx, 4, shade(top, 0.75));
    roundRect(ctx, 220, 590, 200, 34, 10);
    fillStroke(ctx, accent, 5);
    path(ctx, [[320, 440], [320, 540]]);
    stroke(ctx, 9, '#d4a017');
    path(ctx, [[292, 470], [348, 470]]);
    stroke(ctx, 9, '#d4a017');
    return;
  }
  if (outfit === 'lungi') {
    drawLegs(ctx, 815);
    path(ctx, [[222, 640], [418, 640], [434, 822], [206, 822]], true);
    ctx.fillStyle = bottom;
    ctx.fill();
    ctx.save();
    ctx.clip();
    checks(ctx, 200, 640, 440, 822, accent, 30, 7);
    ctx.restore();
    path(ctx, [[222, 640], [418, 640], [434, 822], [206, 822]], true);
    stroke(ctx, 7);
    roundRect(ctx, 226, 398, 188, 262, 34);
    fillStroke(ctx, top);
    return;
  }
  if (outfit === 'kurta') {
    drawLegs(ctx, 770);
    path(ctx, [[292, 770], [289, 860]]);
    stroke(ctx, 30, INK);
    path(ctx, [[292, 770], [289, 860]]);
    stroke(ctx, 20, bottom);
    path(ctx, [[348, 770], [351, 860]]);
    stroke(ctx, 30, INK);
    path(ctx, [[348, 770], [351, 860]]);
    stroke(ctx, 20, bottom);
    roundRect(ctx, 222, 398, 196, 380, 30);
    fillStroke(ctx, top);
    path(ctx, [[320, 404], [320, 520]]);
    stroke(ctx, 5, shade(top, 0.7));
    for (const y of [440, 475, 510]) { circle(ctx, 320, y, 6); ctx.fillStyle = shade(top, 0.6); ctx.fill(); }
    return;
  }
  // shirt / suit
  drawLegs(ctx, 740);
  roundRect(ctx, 226, 650, 188, 92, 14);
  fillStroke(ctx, bottom);
  path(ctx, [[320, 690], [320, 742]]);
  stroke(ctx, 5);
  roundRect(ctx, 226, 398, 188, 270, 34);
  fillStroke(ctx, top);
  if (outfit === 'suit') {
    path(ctx, [[268, 402], [320, 520], [372, 402]], true);
    fillStroke(ctx, '#ffffff', 5);
  } else {
    path(ctx, [[285, 400], [320, 400], [306, 445]], true);
    fillStroke(ctx, '#ffffff', 5);
    path(ctx, [[355, 400], [320, 400], [334, 445]], true);
    fillStroke(ctx, '#ffffff', 5);
  }
  if (look.tie) {
    path(ctx, [[310, 412], [330, 412], [340, 560], [320, 585], [300, 560]], true);
    fillStroke(ctx, look.tie, 5);
  }
  roundRect(ctx, 226, 640, 188, 22, 6);
  fillStroke(ctx, '#3b2a1e', 5);
  roundRect(ctx, 306, 642, 28, 18, 3);
  ctx.fillStyle = '#e0b43a';
  ctx.fill();
}

// ---------- head ----------
function drawHairBack(ctx: CanvasRenderingContext2D, look: Look) {
  const hc = look.hairColor ?? INK;
  if (look.hair === 'bald_tufts') {
    for (const x of [148, 492]) { ellipse(ctx, x, 245, 40, 50); fillStroke(ctx, '#9e9e9e', 6); }
  }
  if (look.hair === 'bun') { circle(ctx, HX, 52, 52); fillStroke(ctx, hc, 7); }
  if (look.hair === 'long') {
    path(ctx, [[150, 200], [140, 470], [500, 470], [490, 200]], true);
    fillStroke(ctx, hc, 7);
  }
}

function drawHairFront(ctx: CanvasRenderingContext2D, look: Look) {
  const hc = look.hairColor ?? INK;
  const h = look.hair ?? 'none';
  if (h === 'none' || h === 'bald_tufts') return;
  ctx.beginPath();
  if (h === 'swept') {
    ctx.moveTo(150, 232);
    ctx.arc(HX, HY, R + 6, Math.PI * 1.03, Math.PI * 1.97);
    ctx.quadraticCurveTo(472, 120, 382, 126);
    ctx.quadraticCurveTo(300, 92, 232, 150);
    ctx.quadraticCurveTo(176, 182, 150, 232);
  } else if (h === 'side') {
    ctx.moveTo(146, 262);
    ctx.arc(HX, HY, R + 10, Math.PI * 1.06, Math.PI * 1.94);
    ctx.quadraticCurveTo(486, 150, 410, 112);
    ctx.quadraticCurveTo(300, 150, 230, 128);
    ctx.quadraticCurveTo(160, 160, 146, 262);
  } else if (h === 'bun' || h === 'long') {
    ctx.moveTo(150, 240);
    ctx.arc(HX, HY, R + 5, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(470, 120, 320, 100);
    ctx.quadraticCurveTo(170, 120, 150, 240);
  } else if (h === 'short') {
    ctx.moveTo(165, 175);
    ctx.arc(HX, HY, R + 5, Math.PI * 1.12, Math.PI * 1.88);
    ctx.quadraticCurveTo(320, 95, 165, 175);
  }
  ctx.fillStyle = hc;
  ctx.fill();
  stroke(ctx, 7);
  if (h === 'bun' || h === 'long') {
    path(ctx, [[320, 58], [320, 102]]);
    stroke(ctx, 4, '#555');
  }
}

function drawHat(ctx: CanvasRenderingContext2D, look: Look) {
  const hat = look.hat ?? 'none';
  if (hat === 'none') return;
  if (hat === 'gamcha') {
    const col = look.hatColor ?? '#d32f2f';
    ctx.save();
    circle(ctx, HX, HY, R + 8);
    ctx.clip();
    ctx.beginPath();
    ctx.rect(120, 40, 400, 112);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    checks(ctx, 120, 40, 520, 152, col, 34, 9);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(158, 152);
    ctx.lineTo(482, 152);
    stroke(ctx, 7);
    ctx.beginPath();
    ctx.arc(HX, HY, R + 2, Math.PI * 1.22, Math.PI * 1.78);
    stroke(ctx, 7);
    path(ctx, [[478, 120], [548, 150], [512, 196], [470, 160]], true);
    fillStroke(ctx, '#ffffff', 6);
    path(ctx, [[500, 140], [520, 175]]);
    stroke(ctx, 6, col);
    return;
  }
  if (hat === 'zucchetto') {
    ctx.beginPath();
    ctx.arc(HX, HY, R + 3, Math.PI * 1.3, Math.PI * 1.7);
    ctx.closePath();
    fillStroke(ctx, look.hatColor ?? '#7b1fa2', 6);
    return;
  }
  if (hat === 'topi') {
    path(ctx, [[188, 108], [452, 108], [430, 40], [210, 40]], true);
    fillStroke(ctx, look.hatColor ?? '#fafafa', 7);
    path(ctx, [[215, 80], [425, 80]]);
    stroke(ctx, 4, '#bbb');
    return;
  }
  if (hat === 'cap') {
    const col = look.hatColor ?? '#1565c0';
    ctx.beginPath();
    ctx.arc(HX, HY, R + 6, Math.PI * 1.08, Math.PI * 1.92);
    ctx.closePath();
    fillStroke(ctx, col, 7);
    path(ctx, [[300, 130], [520, 130], [540, 150], [300, 150]], true);
    fillStroke(ctx, shade(col, 0.7), 6);
  }
}

const EL: P = [262, 232];
const ER: P = [378, 232];

function brow(ctx: CanvasRenderingContext2D, a: P, b: P) {
  path(ctx, [a, b]);
  stroke(ctx, 14);
}

function drawFace(ctx: CanvasRenderingContext2D, look: Look, face: Face) {
  const by = 168;
  // brows
  switch (face) {
    case 'angry': case 'shout': case 'focused':
      brow(ctx, [222, by - 6], [292, by + (face === 'focused' ? 10 : 22)]);
      brow(ctx, [348, by + (face === 'focused' ? 10 : 22)], [418, by - 6]);
      break;
    case 'sad': case 'worried':
      brow(ctx, [222, by + 14], [292, by - 8]);
      brow(ctx, [348, by - 8], [418, by + 14]);
      break;
    case 'shocked':
      brow(ctx, [226, by - 22], [292, by - 30]);
      brow(ctx, [348, by - 30], [414, by - 22]);
      break;
    case 'smug':
      brow(ctx, [222, by + 4], [292, by + 4]);
      brow(ctx, [348, by - 14], [418, by - 2]);
      break;
    default:
      brow(ctx, [224, by], [292, by - 4]);
      brow(ctx, [348, by - 4], [416, by]);
  }
  // eyes
  ctx.fillStyle = INK;
  for (const e of [EL, ER]) {
    if (face === 'shocked') {
      circle(ctx, e[0], e[1], 27);
      fillStroke(ctx, '#ffffff', 5);
      circle(ctx, e[0], e[1], 11);
      ctx.fillStyle = INK;
      ctx.fill();
    } else if (face === 'grin') {
      ctx.beginPath();
      ctx.arc(e[0], e[1] + 10, 18, Math.PI * 1.15, Math.PI * 1.85);
      stroke(ctx, 9);
    } else if (face === 'laugh') {
      const s = e === EL ? 1 : -1;
      path(ctx, [[e[0] - 16 * s, e[1] - 14], [e[0] + 14 * s, e[1]], [e[0] - 16 * s, e[1] + 14]]);
      stroke(ctx, 9);
    } else if (face === 'smug') {
      path(ctx, [[e[0] - 20, e[1]], [e[0] + 20, e[1]]]);
      stroke(ctx, 9);
    } else {
      circle(ctx, e[0], e[1], 15);
      ctx.fillStyle = INK;
      ctx.fill();
    }
  }
  // mustache
  const my = look.mustache ? 12 : 0;
  // mouth
  const mx = 320;
  const mY = 318 + my;
  switch (face) {
    case 'smile':
      ctx.beginPath();
      ctx.arc(mx, mY - 24, 40, Math.PI * 0.2, Math.PI * 0.8);
      stroke(ctx, 9);
      break;
    case 'grin': case 'laugh':
      ctx.beginPath();
      ctx.moveTo(mx - 52, mY - 10);
      ctx.lineTo(mx + 52, mY - 10);
      ctx.quadraticCurveTo(mx + 48, mY + 46, mx, mY + 46);
      ctx.quadraticCurveTo(mx - 48, mY + 46, mx - 52, mY - 10);
      ctx.closePath();
      fillStroke(ctx, '#5a1414', 7);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx - 60, mY - 12, 120, 16);
      ellipse(ctx, mx, mY + 44, 26, 14);
      ctx.fillStyle = '#e57373';
      ctx.fill();
      ctx.restore();
      break;
    case 'shout':
      ellipse(ctx, mx, mY + 10, 30, 34);
      fillStroke(ctx, '#5a1414', 7);
      ellipse(ctx, mx, mY + 30, 18, 10);
      ctx.fillStyle = '#e57373';
      ctx.fill();
      break;
    case 'shocked':
      ellipse(ctx, mx, mY + 8, 18, 24);
      fillStroke(ctx, '#5a1414', 7);
      break;
    case 'sad':
      ctx.beginPath();
      ctx.arc(mx, mY + 30, 36, Math.PI * 1.2, Math.PI * 1.8);
      stroke(ctx, 9);
      break;
    case 'worried':
      ctx.beginPath();
      ctx.moveTo(mx - 30, mY + 6);
      ctx.quadraticCurveTo(mx - 15, mY - 6, mx, mY + 4);
      ctx.quadraticCurveTo(mx + 15, mY + 14, mx + 30, mY + 2);
      stroke(ctx, 8);
      break;
    case 'smug':
      ctx.beginPath();
      ctx.moveTo(mx - 28, mY + 4);
      ctx.quadraticCurveTo(mx + 10, mY + 12, mx + 36, mY - 12);
      stroke(ctx, 9);
      break;
    case 'angry':
      path(ctx, [[mx - 28, mY + 6], [mx + 28, mY + 6]]);
      stroke(ctx, 9);
      break;
    default:
      path(ctx, [[mx - 24, mY], [mx + 24, mY]]);
      stroke(ctx, 9);
  }
  if (look.mustache) {
    ctx.beginPath();
    ctx.moveTo(mx, 284);
    ctx.bezierCurveTo(mx - 30, 268, mx - 70, 276, mx - 84, 300);
    ctx.bezierCurveTo(mx - 92, 286, mx - 100, 292, mx - 96, 306);
    ctx.bezierCurveTo(mx - 60, 318, mx - 24, 308, mx, 300);
    ctx.bezierCurveTo(mx + 24, 308, mx + 60, 318, mx + 96, 306);
    ctx.bezierCurveTo(mx + 100, 292, mx + 92, 286, mx + 84, 300);
    ctx.bezierCurveTo(mx + 70, 276, mx + 30, 268, mx, 284);
    ctx.fillStyle = INK;
    ctx.fill();
  }
  if (look.glasses) {
    for (const e of [EL, ER]) {
      circle(ctx, e[0], e[1], 38);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fill();
      stroke(ctx, 5);
    }
    path(ctx, [[300, 228], [340, 228]]);
    stroke(ctx, 5);
  }
  if (look.bindi) {
    circle(ctx, 320, 192, 9);
    ctx.fillStyle = '#d50000';
    ctx.fill();
  }
}

function drawItem(ctx: CanvasRenderingContext2D, item: Item, hands: P[]) {
  if (item === 'nosecone') {
    roundRect(ctx, 268, -30, 104, 92, 6);
    fillStroke(ctx, '#e8e8e8', 7);
    path(ctx, [[268, -30], [372, -30], [320, -110]], true);
    fillStroke(ctx, '#d84315', 7);
    path(ctx, [[268, 20], [372, 20]]);
    stroke(ctx, 5);
  } else if (item === 'milkcan') {
    const [x, y] = hands[1];
    roundRect(ctx, x - 40, y - 10, 80, 110, 16);
    fillStroke(ctx, '#cfd8dc', 7);
    roundRect(ctx, x - 26, y - 34, 52, 30, 6);
    fillStroke(ctx, '#b0bec5', 6);
  } else if (item === 'tiffin') {
    const [x, y] = hands[1];
    for (let i = 0; i < 3; i++) { roundRect(ctx, x - 42, y + 8 + i * 38, 84, 34, 10); fillStroke(ctx, '#cfd8dc', 6); }
    path(ctx, [[x - 30, y + 8], [x - 30, y - 30], [x + 30, y - 30], [x + 30, y + 8]]);
    stroke(ctx, 7);
  } else if (item === 'papad') {
    const [x, y] = hands[1];
    circle(ctx, x, y - 50, 62);
    fillStroke(ctx, '#f3d27a', 7);
    for (const [dx, dy] of [[-20, -60], [18, -38], [8, -80], [-14, -28]]) { circle(ctx, x + dx, y + dy, 5); ctx.fillStyle = '#b8862b'; ctx.fill(); }
  } else if (item === 'chalk') {
    const [x, y] = hands[1];
    path(ctx, [[x - 6, y - 10], [x + 16, y - 46]]);
    stroke(ctx, 12, '#fafafa');
  } else if (item === 'book') {
    const [x, y] = hands[0];
    roundRect(ctx, x - 10, y - 70, 70, 96, 6);
    fillStroke(ctx, '#1e88e5', 6);
  } else if (item === 'cards') {
    const [x, y] = hands[1];
    [-0.35, 0, 0.35].forEach((a, i) => {
      ctx.save(); ctx.translate(x, y - 20); ctx.rotate(a);
      roundRect(ctx, -32, -92, 64, 92, 8); fillStroke(ctx, '#ffffff', 5);
      ctx.fillStyle = i === 1 ? INK : '#d32f2f'; ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(['7', 'A', '3'][i], 0, -36);
      ctx.restore();
    });
  } else if (item === 'rollingpin') {
    const [x, y] = hands[1];
    path(ctx, [[x - 120, y + 10], [x + 30, y + 10]]); stroke(ctx, 30); path(ctx, [[x - 120, y + 10], [x + 30, y + 10]]); stroke(ctx, 20, '#c8a26b');
  } else if (item === 'hammer') {
    const [x, y] = hands[1];
    path(ctx, [[x, y + 10], [x + 30, y - 120]]); stroke(ctx, 26); path(ctx, [[x, y + 10], [x + 30, y - 120]]); stroke(ctx, 16, '#a1683a');
    ctx.save(); ctx.translate(x + 32, y - 128); ctx.rotate(0.22);
    roundRect(ctx, -52, -26, 104, 52, 8); fillStroke(ctx, '#78909c', 7);
    ctx.restore();
    const [lx, ly] = hands[0];
    path(ctx, [[lx + 4, ly + 20], [lx - 10, ly - 60]]); stroke(ctx, 18); path(ctx, [[lx + 4, ly + 20], [lx - 10, ly - 60]]); stroke(ctx, 10, '#b0bec5');
  } else if (item === 'sapling') {
    const [x, y] = hands[1];
    roundRect(ctx, x - 34, y - 30, 68, 60, 10); fillStroke(ctx, '#8d6e63', 6);
    path(ctx, [[x, y - 30], [x, y - 120]]); stroke(ctx, 8, '#558b2f');
    for (const [dx, dy, a] of [[-26, -80, -0.6], [26, -100, 0.6], [-20, -125, -0.4], [18, -140, 0.4]]) {
      ctx.save(); ctx.translate(x + dx, y + dy); ctx.rotate(a); ellipse(ctx, 0, 0, 30, 13); fillStroke(ctx, '#7cb342', 5); ctx.restore();
    }
  } else if (item === 'dropper') {
    const [x, y] = hands[1];
    roundRect(ctx, x - 20, y - 70, 40, 76, 10); fillStroke(ctx, '#e3f2fd', 6);
    roundRect(ctx, x - 20, y - 40, 40, 46, 10); fillStroke(ctx, '#ec407a', 6);
    path(ctx, [[x - 8, y - 70], [x - 4, y - 104], [x + 4, y - 104], [x + 8, y - 70]], true); fillStroke(ctx, '#fafafa', 5);
  } else if (item === 'ballot') {
    const [x, y] = hands[1];
    ctx.save(); ctx.translate(x, y - 40); ctx.rotate(-0.12);
    roundRect(ctx, -46, -62, 92, 124, 6); fillStroke(ctx, '#ffffff', 6);
    path(ctx, [[-22, 0], [-6, 20], [26, -24]]); stroke(ctx, 9, '#1e88e5');
    ctx.restore();
  } else if (item === 'pad') {
    const [x, y] = hands[1];
    roundRect(ctx, x - 50, y - 70, 100, 70, 8);
    fillStroke(ctx, '#fff8e1', 6);
  }
}

export function drawCharacter(ctx: CanvasRenderingContext2D, look: Look, face: Face, pose: Pose, item: Item) {
  ctx.save();
  ctx.translate(0, OY);
  const arms = armsFor(pose);
  const crossed = pose === 'arms_crossed';
  drawHairBack(ctx, look);
  drawBody(ctx, look);
  if (!crossed) { drawArm(ctx, arms.L); drawArm(ctx, arms.R); }
  // head
  circle(ctx, HX, HY, R);
  fillStroke(ctx, look.skin ?? '#ffffff', 9);
  drawHairFront(ctx, look);
  drawHat(ctx, look);
  drawFace(ctx, look, face);
  if (crossed) { drawArm(ctx, arms.L); drawArm(ctx, arms.R); }
  if (item !== 'none') drawItem(ctx, item, [arms.L[2], arms.R[2]]);
  drawHand(ctx, arms.L[2]);
  drawHand(ctx, arms.R[2]);
  ctx.restore();
}

// ---------- prop cards ----------
export const PROP_CARDS: Record<string, {w: number; h: number; height: number}> = {
  bicycle: {w: 900, h: 600, height: 1.3},
  bicycle_rocket: {w: 900, h: 600, height: 1.3},
  bicycle_tiffins: {w: 900, h: 600, height: 1.3},
  oxcart: {w: 1000, h: 620, height: 1.5},
  flag_india: {w: 300, h: 560, height: 1.4},
  cow: {w: 800, h: 560, height: 1.25},
  buffalo: {w: 800, h: 560, height: 1.25},
  blackboard: {w: 1000, h: 700, height: 1.9},
  sign: {w: 700, h: 420, height: 1.0},
  elephant: {w: 1000, h: 760, height: 2.3},
  snake: {w: 800, h: 300, height: 0.32},
  lion: {w: 900, h: 600, height: 1.2},
  tiger: {w: 900, h: 600, height: 1.15},
  evm: {w: 600, h: 520, height: 0.95},
};

function wheel(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  circle(ctx, x, y, r);
  stroke(ctx, 16);
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    path(ctx, [[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r]]);
    stroke(ctx, 3, '#777');
  }
  ctx.restore();
  circle(ctx, x, y, 12);
  ctx.fillStyle = INK;
  ctx.fill();
}

function thick(ctx: CanvasRenderingContext2D, pts: P[], color: string, w: number) {
  path(ctx, pts);
  stroke(ctx, w + 8);
  path(ctx, pts);
  stroke(ctx, w, color);
}

export function propTexture(kind: string, label?: string) {
  const spec = PROP_CARDS[kind];
  if (!spec) throw new Error(`Unknown prop card "${kind}"`);
  return makeTexture(JSON.stringify(['p', kind, label]), spec.w, spec.h, (ctx) => {
    if (kind.startsWith('bicycle')) {
      wheel(ctx, 220, 450, 125);
      wheel(ctx, 680, 450, 125);
      const red = '#c62828';
      thick(ctx, [[220, 450], [400, 450], [330, 285], [220, 450]], red, 14);
      thick(ctx, [[400, 450], [575, 270], [330, 285]], red, 14);
      thick(ctx, [[575, 270], [680, 450]], red, 14);
      thick(ctx, [[330, 285], [318, 238]], '#555', 10);
      ellipse(ctx, 315, 232, 48, 16);
      fillStroke(ctx, '#3e2723', 6);
      thick(ctx, [[575, 270], [592, 205], [530, 196]], '#555', 10);
      if (kind === 'bicycle_rocket') {
        roundRect(ctx, 150, 150, 600, 64, 10);
        fillStroke(ctx, '#ececec', 7);
        path(ctx, [[750, 150], [850, 182], [750, 214]], true);
        fillStroke(ctx, '#d84315', 7);
        path(ctx, [[150, 150], [100, 120], [100, 244], [150, 214]], true);
        fillStroke(ctx, '#90a4ae', 6);
        for (const x of [300, 520]) { path(ctx, [[x, 140], [x + 20, 290]]); stroke(ctx, 7, '#8d6e63'); }
      }
      if (kind === 'bicycle_tiffins') {
        for (let i = 0; i < 6; i++) {
          const x = 120 + i * 105;
          roundRect(ctx, x, 120, 88, 120, 14);
          fillStroke(ctx, '#cfd8dc', 6);
          path(ctx, [[x + 10, 160], [x + 78, 160]]);
          stroke(ctx, 4, '#90a4ae');
          circle(ctx, x + 44, 200, 12);
          ctx.fillStyle = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa', '#fb8c00'][i];
          ctx.fill();
        }
      }
      return;
    }
    if (kind === 'oxcart') {
      roundRect(ctx, 470, 230, 440, 150, 10);
      fillStroke(ctx, '#a1683a', 7);
      for (const x of [560, 650, 740, 830]) { path(ctx, [[x, 232], [x, 378]]); stroke(ctx, 4, '#6d4325'); }
      roundRect(ctx, 520, 170, 330, 60, 12);
      fillStroke(ctx, '#ececec', 6);
      path(ctx, [[850, 170], [910, 200], [850, 230]], true);
      fillStroke(ctx, '#d84315', 6);
      wheel(ctx, 700, 440, 135);
      thick(ctx, [[150, 260], [480, 300]], '#6d4325', 10);
      for (const x of [140, 190, 320, 370]) { path(ctx, [[x, 360], [x - 4, 540]]); stroke(ctx, 16); }
      ellipse(ctx, 260, 330, 175, 100);
      fillStroke(ctx, '#f1ede4', 8);
      circle(ctx, 95, 270, 70);
      fillStroke(ctx, '#f1ede4', 8);
      ctx.beginPath();
      ctx.moveTo(60, 215); ctx.quadraticCurveTo(30, 150, 70, 130);
      stroke(ctx, 12);
      ctx.beginPath();
      ctx.moveTo(130, 215); ctx.quadraticCurveTo(160, 150, 120, 130);
      stroke(ctx, 12);
      circle(ctx, 75, 265, 10); ctx.fillStyle = INK; ctx.fill();
      circle(ctx, 115, 265, 10); ctx.fill();
      ellipse(ctx, 95, 310, 34, 20); fillStroke(ctx, '#e8b4a8', 6);
      return;
    }
    if (kind === 'cow' || kind === 'buffalo') {
      const buff = kind === 'buffalo';
      const body = buff ? '#4a4a4a' : '#fafafa';
      for (const x of [230, 290, 520, 580]) { path(ctx, [[x, 340], [x - 4, 520]]); stroke(ctx, 16); }
      ellipse(ctx, 400, 300, 240, 120);
      fillStroke(ctx, body, 8);
      if (!buff) for (const [x, y, r] of [[330, 260, 50], [480, 330, 40], [420, 230, 26]]) { circle(ctx, x, y, r); ctx.fillStyle = INK; ctx.fill(); }
      if (buff) {
        ctx.beginPath(); ctx.moveTo(70, 180); ctx.quadraticCurveTo(10, 120, 60, 90); stroke(ctx, 16, '#9e9e9e');
        ctx.beginPath(); ctx.moveTo(190, 180); ctx.quadraticCurveTo(250, 120, 200, 90); stroke(ctx, 16, '#9e9e9e');
      }
      circle(ctx, 130, 230, 80);
      fillStroke(ctx, body, 8);
      if (buff) { circle(ctx, 110, 210, 14); ctx.fillStyle = '#ffffff'; ctx.fill(); circle(ctx, 160, 210, 14); ctx.fill(); }
      ellipse(ctx, 110, 280, 44, 28); fillStroke(ctx, '#f4b6b0', 6);
      circle(ctx, 110, 210, 10); ctx.fillStyle = INK; ctx.fill();
      circle(ctx, 160, 210, 10); ctx.fill();
      if (!buff) { path(ctx, [[90, 160], [70, 120]]); stroke(ctx, 12); path(ctx, [[170, 160], [190, 120]]); stroke(ctx, 12); }
      ellipse(ctx, 420, 430, 50, 26); fillStroke(ctx, '#f4b6b0', 6);
      return;
    }
    if (kind === 'flag_india') {
      path(ctx, [[30, 20], [30, 550]]);
      stroke(ctx, 14, '#6d4c41');
      const fx = 40, fy = 30, fw = 240, fh = 160;
      ctx.fillStyle = '#FF9933'; ctx.fillRect(fx, fy, fw, fh / 3);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(fx, fy + fh / 3, fw, fh / 3);
      ctx.fillStyle = '#138808'; ctx.fillRect(fx, fy + (2 * fh) / 3, fw, fh / 3);
      const cx = fx + fw / 2, cy = fy + fh / 2;
      circle(ctx, cx, cy, 22); stroke(ctx, 4, '#000080');
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        path(ctx, [[cx, cy], [cx + Math.cos(a) * 22, cy + Math.sin(a) * 22]]);
        stroke(ctx, 1.5, '#000080');
      }
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(fx, fy, fw, fh);
      return;
    }
    if (kind === 'blackboard') {
      roundRect(ctx, 20, 20, 960, 600, 18);
      fillStroke(ctx, '#8d6e63', 8);
      roundRect(ctx, 50, 50, 900, 540, 10);
      fillStroke(ctx, '#2e4d3a', 6);
      ctx.fillStyle = '#f5f5f5';
      ctx.font = 'bold 64px sans-serif';
      ctx.textAlign = 'center';
      (label ?? '').split('\n').forEach((l, i) => ctx.fillText(l, 500, 170 + i * 110));
      path(ctx, [[200, 620], [180, 690]]); stroke(ctx, 14);
      path(ctx, [[800, 620], [820, 690]]); stroke(ctx, 14);
      return;
    }
    if (kind === 'elephant') {
      const g = '#90a4ae';
      for (const x of [300, 390, 640, 730]) { roundRect(ctx, x - 40, 420, 80, 300, 30); fillStroke(ctx, shade(g, 0.86), 8); }
      ellipse(ctx, 530, 380, 330, 210); fillStroke(ctx, g, 9);
      path(ctx, [[855, 330], [930, 420], [910, 440]]); stroke(ctx, 10);
      circle(ctx, 250, 300, 160); fillStroke(ctx, g, 9);
      ellipse(ctx, 330, 300, 110, 140); fillStroke(ctx, shade(g, 1.12), 8);
      ctx.beginPath(); ctx.moveTo(140, 360); ctx.quadraticCurveTo(80, 520, 140, 640); ctx.lineCap = 'round'; ctx.lineWidth = 78; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(140, 360); ctx.quadraticCurveTo(80, 520, 140, 640); ctx.lineWidth = 62; ctx.strokeStyle = g; ctx.stroke();
      path(ctx, [[180, 400], [130, 470]]); stroke(ctx, 26); path(ctx, [[180, 400], [130, 470]]); stroke(ctx, 16, '#fffde7');
      circle(ctx, 200, 260, 16); ctx.fillStyle = INK; ctx.fill();
      return;
    }
    if (kind === 'snake') {
      ctx.beginPath(); ctx.moveTo(60, 200);
      for (let x = 60; x <= 700; x += 20) ctx.lineTo(x, 200 + Math.sin(x / 70) * 50);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 64; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 48; ctx.strokeStyle = '#7cb342'; ctx.stroke();
      ellipse(ctx, 730, 200 + Math.sin(700 / 70) * 50, 60, 40); fillStroke(ctx, '#7cb342', 8);
      circle(ctx, 750, 185 + Math.sin(700 / 70) * 50, 9); ctx.fillStyle = INK; ctx.fill();
      return;
    }
    if (kind === 'lion') {
      const body = '#e0a84a';
      for (const x of [300, 360, 640, 700]) { roundRect(ctx, x - 30, 340, 60, 220, 24); fillStroke(ctx, shade(body, 0.88), 8); }
      ellipse(ctx, 520, 330, 260, 130); fillStroke(ctx, body, 9);
      ctx.beginPath(); ctx.moveTo(770, 320); ctx.quadraticCurveTo(870, 300, 860, 200); stroke(ctx, 14);
      circle(ctx, 860, 190, 26); fillStroke(ctx, '#8d5524', 6);
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; circle(ctx, 230 + Math.cos(a) * 125, 250 + Math.sin(a) * 125, 62); fillStroke(ctx, '#8d5524', 8); }
      circle(ctx, 230, 250, 130); ctx.fillStyle = '#8d5524'; ctx.fill();
      circle(ctx, 230, 260, 100); fillStroke(ctx, body, 8);
      circle(ctx, 195, 240, 11); ctx.fillStyle = INK; ctx.fill(); circle(ctx, 265, 240, 11); ctx.fill();
      path(ctx, [[215, 285], [245, 285], [230, 305]], true); ctx.fill();
      return;
    }
    if (kind === 'tiger') {
      const body = '#f08a24';
      for (const x of [300, 360, 640, 700]) { roundRect(ctx, x - 30, 340, 60, 220, 24); fillStroke(ctx, shade(body, 0.9), 8); }
      ellipse(ctx, 520, 330, 260, 125); fillStroke(ctx, body, 9);
      ctx.save(); ellipse(ctx, 520, 330, 252, 117); ctx.clip();
      for (const x of [360, 430, 500, 570, 640, 710]) { path(ctx, [[x, 200], [x + 24, 280], [x - 6, 330]]); stroke(ctx, 18); }
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(770, 320); ctx.quadraticCurveTo(870, 300, 860, 190); stroke(ctx, 22); ctx.beginPath(); ctx.moveTo(770, 320); ctx.quadraticCurveTo(870, 300, 860, 190); stroke(ctx, 12, body);
      for (const dx of [-70, 70]) { circle(ctx, 230 + dx, 160, 34); fillStroke(ctx, body, 8); }
      circle(ctx, 230, 250, 110); fillStroke(ctx, body, 9);
      for (const [a, b] of [[[150, 220], [190, 235]], [[310, 220], [270, 235]], [[205, 160], [215, 195]], [[255, 160], [245, 195]]]) { path(ctx, [a as P, b as P]); stroke(ctx, 12); }
      ellipse(ctx, 230, 295, 62, 42); fillStroke(ctx, '#fff8ee', 6);
      circle(ctx, 195, 245, 11); ctx.fillStyle = INK; ctx.fill(); circle(ctx, 265, 245, 11); ctx.fill();
      path(ctx, [[215, 280], [245, 280], [230, 298]], true); ctx.fill();
      return;
    }
    if (kind === 'evm') {
      path(ctx, [[120, 400], [100, 510]]); stroke(ctx, 16); path(ctx, [[480, 400], [500, 510]]); stroke(ctx, 16);
      roundRect(ctx, 40, 40, 520, 380, 26); fillStroke(ctx, '#eceff1', 9);
      for (let i = 0; i < 4; i++) {
        roundRect(ctx, 80, 80 + i * 82, 300, 60, 8); fillStroke(ctx, '#ffffff', 5);
        circle(ctx, 450, 110 + i * 82, 26); fillStroke(ctx, '#1e88e5', 6);
        circle(ctx, 120, 110 + i * 82, 14); ctx.fillStyle = ['#e53935', '#43a047', '#fb8c00', '#8e24aa'][i]; ctx.fill();
      }
      return;
    }
    if (kind === 'sign') {
      path(ctx, [[350, 300], [350, 415]]); stroke(ctx, 18, '#6d4c41');
      roundRect(ctx, 20, 20, 660, 290, 22);
      fillStroke(ctx, '#fff3c4', 9);
      ctx.fillStyle = INK;
      ctx.font = 'bold 76px sans-serif';
      ctx.textAlign = 'center';
      (label ?? '').split('\n').forEach((l, i, arr) => ctx.fillText(l, 350, 165 - (arr.length - 1) * 42 + i * 88 + 20));
    }
  });
}

// ---------- sprites ----------
export type SpriteKind = '!' | '?' | 'sparkle' | 'zzz' | 'sweat' | 'heart' | 'idea';
export function spriteTexture(kind: SpriteKind) {
  return makeTexture('s' + kind, 256, 256, (ctx) => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (kind === '!' || kind === '?' || kind === 'zzz') {
      ctx.font = `900 ${kind === 'zzz' ? 110 : 220}px sans-serif`;
      ctx.lineWidth = 16;
      ctx.strokeStyle = INK;
      const t = kind === 'zzz' ? 'zzz' : kind;
      ctx.strokeText(t, 128, 136);
      ctx.fillStyle = kind === '!' ? '#e53935' : kind === '?' ? '#ffb300' : '#90caf9';
      ctx.fillText(t, 128, 136);
      return;
    }
    if (kind === 'sparkle' || kind === 'idea') {
      const s = (cx: number, cy: number, r: number) => {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
          const rr = i % 2 === 0 ? r : r * 0.32;
          ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        ctx.closePath();
        fillStroke(ctx, '#ffd54f', 7);
      };
      s(118, 130, 100);
      s(214, 50, 34);
      return;
    }
    if (kind === 'sweat') {
      ctx.beginPath();
      ctx.moveTo(128, 30);
      ctx.quadraticCurveTo(210, 150, 128, 220);
      ctx.quadraticCurveTo(46, 150, 128, 30);
      fillStroke(ctx, '#64b5f6', 8);
      return;
    }
    if (kind === 'heart') {
      ctx.beginPath();
      ctx.moveTo(128, 220);
      ctx.bezierCurveTo(20, 140, 30, 40, 128, 80);
      ctx.bezierCurveTo(226, 40, 236, 140, 128, 220);
      fillStroke(ctx, '#e53935', 8);
    }
  });
}
