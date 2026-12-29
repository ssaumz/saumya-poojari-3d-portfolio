// Hands slow jobs to a background worker. If the browser has none, or it fails, the same work is done here.
import { grow } from './cat.shape.js';
import { surfaces } from './surfaces.js';
let team, n = 0; const waiting = new Map();
function ask(msg) {
  team ||= [0, 1].map(() => { const w = new Worker(new URL('./prep.worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: q }) => { const [ok, no] = waiting.get(q.id); waiting.delete(q.id); q.error ? no(new Error(q.error)) : ok(q.out); }; w.onerror = () => { for (const [, no] of waiting.values()) no(new Error('no worker')); waiting.clear(); }; return w; });
  return new Promise((ok, no) => { const id = ++n; waiting.set(id, [ok, no]); team[msg.url ? 1 : 0].postMessage({ id, ...msg }); });
}
export const growCat = fine => ask({ fine }).catch(() => grow(fine));
const picture = async u => { const i = new Image(); i.src = u; await i.decode(); return i; }, canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const unpack = at => { const url = new URL(at, document.baseURI).href; return ask({ url }).catch(() => surfaces(url, picture, canvas)); };
export const dismiss = () => { team?.forEach(w => w.terminate()); team = null; };
