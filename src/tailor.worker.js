import { outfit } from './body.js';
onmessage = ({ data: [id, k, l] }) => { const g = outfit(k, [1, 1.55, 2.3][l]); postMessage([id, l, g], Object.values(g).map(a => a.buffer)); };
