// Two slow jobs of the opening, done in the background: growing the cat, and unpacking the surface textures.
import { grow } from './cat.shape.js';
onmessage = async ({ data: { id, url, fine } }) => {
  try {
    if (!url) { const g = grow(fine); postMessage({ id, out: g }, Object.values(g).map(a => a.buffer)); return; }
    const i = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
    const data = new Uint8Array(g.getImageData(0, 0, i.width, i.height).data.buffer); postMessage({ id, out: { data, w: i.width, h: i.height } }, [data.buffer]);
  } catch (e) { postMessage({ id, error: String(e) }); }
};
