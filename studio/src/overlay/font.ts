import {continueRender, delayRender, staticFile} from 'remotion';

// Poppins ExtraBold, bundled locally (SIL Open Font License, see public/fonts/OFL.txt) so renders work offline.
export const fontFamily = 'PoppinsXB';

if (typeof document !== 'undefined' && !document.getElementById('poppins-xb')) {
  const handle = delayRender('Loading Poppins');
  const face = new FontFace(fontFamily, `url(${staticFile('fonts/Poppins-ExtraBold.woff2')}) format('woff2')`, {weight: '800'});
  face
    .load()
    .then((f) => {
      (document.fonts as unknown as {add: (f: FontFace) => void}).add(f);
      const marker = document.createElement('meta');
      marker.id = 'poppins-xb';
      document.head.appendChild(marker);
      continueRender(handle);
    })
    .catch((e) => {
      console.error('Font failed', e);
      continueRender(handle);
    });
}
