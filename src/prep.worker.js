// Two slow jobs of the opening, done in the background: growing the cat, and unpacking the surface textures.
import { grow } from './cat.shape.js';
import { surfaces } from './surfaces.js';
const picture = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
onmessage = async ({ data: { id, url, fine } }) => {
  try { const out = url ? await surfaces(url, picture, (w, h) => new OffscreenCanvas(w, h)) : grow(fine); postMessage({ id, out }, Object.values(out).map(a => a.buffer).filter(Boolean)); } catch (e) { postMessage({ id, error: String(e) }); }
};
