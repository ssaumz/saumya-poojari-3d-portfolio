// Long building work is cut into short pieces, so the page keeps drawing and answering while a city goes up.
let began = 0; const wake = [], ch = new MessageChannel(); ch.port1.onmessage = () => wake.shift()?.();
const turn = () => new Promise(r => { if (pace.frame && !document.hidden) requestAnimationFrame(() => setTimeout(r)); else { wake.push(r); ch.port2.postMessage(0); } });
// budget: longest piece in milliseconds. frame: do one piece for each drawn frame, for when something is moving on screen
export const pace = { budget: 10, frame: false };
export async function breath() { if (performance.now() - began < pace.budget) return; await turn(); began = performance.now(); }
