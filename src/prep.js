// Hands slow jobs to a background worker. If the browser has none, or it fails, the same work is done here.
import { grow } from './cat.shape.js';
let team, n = 0; const waiting = new Map();
function ask(msg) {
  team ||= [0, 1].map(() => { const w = new Worker(new URL('./prep.worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: q }) => { const [ok, no] = waiting.get(q.id); waiting.delete(q.id); q.error ? no(new Error(q.error)) : ok(q.out); }; w.onerror = () => { for (const [, no] of waiting.values()) no(new Error('no worker')); waiting.clear(); }; return w; });
  return new Promise((ok, no) => { const id = ++n; waiting.set(id, [ok, no]); team[msg.url ? 1 : 0].postMessage({ id, ...msg }); });
}
export const growCat = fine => ask({ fine }).catch(() => grow(fine));
export const unpack = url => ask({ url: new URL(url, document.baseURI).href }).catch(async () => { const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return { data: new Uint8Array(g.getImageData(0, 0, i.width, i.height).data.buffer), w: i.width, h: i.height }; });
export const dismiss = () => { team?.forEach(w => w.terminate()); team = null; };
