import {continueRender, delayRender, staticFile} from 'remotion';

// All fonts are SIL Open Font License, bundled locally (see public/fonts/).
export const SANS = 'PoppinsXB';
export const SERIF = 'PlayfairAd';
export const ARABIC = 'CairoAd';

const faces: [string, string, FontFaceDescriptors][] = [
  [SANS, 'fonts/Poppins-ExtraBold.woff2', {weight: '800'}],
  [SERIF, 'fonts/Playfair-Bold.woff2', {weight: '700'}],
  [SERIF, 'fonts/Playfair-Italic.woff2', {weight: '600', style: 'italic'}],
  [ARABIC, 'fonts/Cairo-Bold-Arabic.woff2', {weight: '700', unicodeRange: 'U+0600-06FF, U+0750-077F, U+FB50-FDFF, U+FE70-FEFF'}],
  [ARABIC, 'fonts/Cairo-Bold-Latin.woff2', {weight: '700', unicodeRange: 'U+0000-00FF'}],
];

if (typeof document !== 'undefined' && !document.getElementById('ad-fonts')) {
  const marker = document.createElement('meta');
  marker.id = 'ad-fonts';
  document.head.appendChild(marker);
  const handle = delayRender('Loading ad fonts');
  Promise.all(
    faces.map(([family, file, desc]) =>
      new FontFace(family, `url(${staticFile(file)}) format('woff2')`, desc).load().then((f) => {
        (document.fonts as unknown as {add: (f: FontFace) => void}).add(f);
      }),
    ),
  )
    .catch((e) => console.error('Font failed', e))
    .finally(() => continueRender(handle));
}
