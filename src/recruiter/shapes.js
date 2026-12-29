// The small drawings on the portfolio page, made as SVG when the site is built. Nothing here runs in the browser.
const near = n => +n.toFixed(1);

// Study and work on one time axis. rows: [name, 'July 2021 – May 2025', kind]
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month = t => { const [m, y] = t.split(' '); return y * 12 + MONTHS.indexOf(m); };
export function timeline(rows, esc) {
  const spans = rows.map(([name, when, kind]) => { const [a, b] = when.split(' – ').map(month); return { name, when, kind, a, b: b + 1 }; }).sort((p, q) => p.a - q.a);
  const y0 = Math.floor(spans[0].a / 12), y1 = Math.ceil(Math.max(...spans.map(s => s.b)) / 12), pc = m => near((m - y0 * 12) / ((y1 - y0) * 12) * 100);
  return `<ul class="gantt">${spans.map(s => `<li class="${s.kind}"><span>${esc(s.name)}</span><i><b style="left:${pc(s.a)}%;width:${near(pc(s.b) - pc(s.a))}%"></b></i><em>${esc(s.when)}</em></li>`).join('')}</ul>
    <p class="axis" aria-hidden="true">${Array.from({ length: y1 - y0 }, (_, i) => `<span>${y0 + i}</span>`).join('')}</p>`;
}

export const ring = (part, text) => { const c = 2 * Math.PI * 38; return `<svg class="ring" viewBox="0 0 96 96" role="img" aria-label="${text}"><circle cx="48" cy="48" r="38"/><circle cx="48" cy="48" r="38" stroke-dasharray="${near(c * part)} ${near(c)}" transform="rotate(-90 48 48)"/><text x="48" y="55">${text}</text></svg>`; };

// How a project works, as columns of steps joined by lines. Used on the project cards that have no screenshot
export function steps(cols, label, esc) {
  const W = 400, H = 168, w = 108, h = 38, gap = (W - 32 - w * cols.length) / (cols.length - 1), x = i => 16 + i * (w + gap), y = (n, k) => H / 2 + (k - (n - 1) / 2) * 56; let lines = '', boxes = '';
  cols.forEach((col, i) => col.forEach((t, k) => { const cy = y(col.length, k), last = i === cols.length - 1; boxes += `<g${last ? ' class="end"' : ''}><rect x="${near(x(i))}" y="${cy - h / 2}" width="${w}" height="${h}" rx="10"/><text x="${near(x(i) + w / 2)}" y="${cy + 5}">${esc(t)}</text></g>`;
    if (!last) cols[i + 1].forEach((_, j) => { const a = x(i) + w, b = x(i + 1), m = (a + b) / 2, ty = y(cols[i + 1].length, j); lines += `<path d="M${near(a)} ${cy}C${near(m)} ${cy} ${near(m)} ${ty} ${near(b)} ${ty}"/>`; }); }));
  return `<svg class="steps" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${lines}${boxes}</svg>`;
}
