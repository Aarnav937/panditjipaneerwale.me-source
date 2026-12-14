// Rebuilds the RRC / Pandit Ji Paneer Wale badge as clean vector art from the client's
// printed logo (straightened, even strokes), then exports transparent PNGs for video.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const {chromium} = createRequire(import.meta.url)('playwright');

const here = path.dirname(new URL(import.meta.url).pathname);
const font = fs.readFileSync(path.join(here, '../public/fonts/Montserrat-Var.woff2')).toString('base64');
const OR = '#E8792B';

// geometry in a -500..500 box
const ring = 446, rw = 20, lw = 25;
const top = -95, bot = 125, mid = top + (bot - top) * 0.5;
function R(x0) {
  const w = 152, bx = x0 + w * 0.56, br = (mid - top) / 2;
  return `M ${x0} ${bot} L ${x0} ${top} L ${bx} ${top} A ${br} ${br} 0 0 1 ${bx} ${mid} L ${x0} ${mid} M ${x0 + w * 0.42} ${mid} L ${x0 + w} ${bot}`;
}
const cr = (bot - top) / 2, cx = 182, cy = (top + bot) / 2;
const a0 = (-42 * Math.PI) / 180;
const yRing = bot;
const xRing = Math.sqrt((ring - rw / 2) ** 2 - yRing ** 2);
const C = `M ${cx + cr * Math.cos(a0)} ${cy + cr * Math.sin(a0)} A ${cr} ${cr} 0 1 0 ${cx} ${bot} L ${xRing} ${yRing}`;
const yL = top;
const xL = -Math.sqrt((ring - rw / 2) ** 2 - yL ** 2);
const leftTick = `M ${xL} ${yL} L ${-300} ${yL}`;

const rt = 362, rb = 398; // text radii (baselines)
const span = (124 * Math.PI) / 180;
const badge = (textCol = OR) => `
  <circle r="490" fill="#fff"/>
  <circle r="${ring}" fill="none" stroke="${OR}" stroke-width="${rw}"/>
  <path d="${leftTick} ${R(-300)} ${R(-112)} ${C}" fill="none" stroke="${OR}" stroke-width="${lw}" stroke-linejoin="miter" stroke-linecap="butt"/>
  <path id="tp" d="M ${-rt} 0 A ${rt} ${rt} 0 0 1 ${rt} 0" fill="none"/>
  <path id="bp" d="M ${-rb} 0 A ${rb} ${rb} 0 0 0 ${rb} 0" fill="none"/>
  <g font-family="M" font-weight="600" font-size="50" fill="${textCol}">
    <text><textPath href="#tp" startOffset="50%" text-anchor="middle" textLength="${(rt * span).toFixed(0)}" lengthAdjust="spacing">PANDIT JI PANEER WALE</textPath></text>
    <text><textPath href="#bp" startOffset="50%" text-anchor="middle" textLength="${(rb * span * 0.96).toFixed(0)}" lengthAdjust="spacing">PANDIT JI PANEER WALE</textPath></text>
  </g>`;

const svgBadge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000">
<defs><style>@font-face{font-family:M;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}</style></defs>${badge()}</svg>`;

const svgLockup = (nameCol) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-560 -500 1120 1330">
<defs><style>@font-face{font-family:M;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}</style></defs>${badge()}
  <g font-family="M" font-weight="700" fill="${nameCol}" text-anchor="middle" letter-spacing="2">
    <text y="640" font-size="72">RRC INTERNATIONAL</text>
    <text y="740" font-size="72">GENERAL TRADING L.L.C<tspan font-size="30" dx="12" dy="-6">(SPC)</tspan></text>
  </g></svg>`;

fs.writeFileSync(path.join(here, 'rrc-badge.svg'), svgBadge);
fs.writeFileSync(path.join(here, 'rrc-lockup-light.svg'), svgLockup('#FFF4E6'));
fs.writeFileSync(path.join(here, 'rrc-lockup-dark.svg'), svgLockup('#7A2E0E'));

const browser = await chromium.launch();
const page = await browser.newPage({deviceScaleFactor: 1});
async function png(svg, w, h, out, bg = 'transparent') {
  await page.setViewportSize({width: w, height: h});
  await page.setContent(`<html><body style="margin:0;background:${bg}"><div style="width:${w}px;height:${h}px">${svg.replace('<svg ', `<svg width="${w}" height="${h}" `)}</div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.screenshot({path: out, omitBackground: bg === 'transparent'});
}
const pub = path.join(here, '../public/pjp');
await png(svgBadge, 1200, 1200, path.join(pub, 'rrc-badge.png'));
await png(svgLockup('#FFF4E6'), 1120, 1330, path.join(pub, 'rrc-lockup-light.png'));
// preview on the brand orange for the client to confirm
const prev = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F07A3A"/><stop offset="1" stop-color="#F6A23A"/></linearGradient></defs><rect width="1600" height="1100" fill="url(#g)"/>
<g transform="translate(800 470) scale(0.72)">${svgLockup('#FFF4E6').replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g></svg>`;
await png(prev, 1600, 1100, path.join(here, 'rrc-logo-preview.png'), '#fff');
await browser.close();
console.log('ok');
