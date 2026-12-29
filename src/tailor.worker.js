import { outfit } from './body.js';
onmessage = ({ data: [id, k, l] }) => { const g = outfit(k, l ? 2.3 : 1); postMessage([id, l, g], Object.values(g).map(a => a.buffer)); };
