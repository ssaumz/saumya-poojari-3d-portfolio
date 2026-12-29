import { ME, SKILLS, CERTS, STOPS } from './data.js';
export const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const INK = ['#8a3222', '#1f6f66', '#a8621a', '#2a4a6a', '#5a5a30'];
const ext = u => (u.startsWith('mailto:') ? '' : ' target="_blank" rel="noopener"');
const RECRUITER = 'recruiter/';
const link = ([t, u], c = '') => `<a class="btn ${c}" href="${esc(u)}"${ext(u)}>${esc(t)}</a>`;
const chips = a => (a?.length ? `<ul class="chips">${a.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '');

export function stamp(stop, cls = '') {
  const i = STOPS.indexOf(stop), shape = ['<circle cx="60" cy="60" r="54"/><circle cx="60" cy="60" r="46" stroke-width="2"/>', '<rect x="6" y="22" width="108" height="76" rx="8"/><rect x="13" y="29" width="94" height="62" rx="4" stroke-width="2"/>', '<path d="M60 5 108 32v56L60 115 12 88V32z"/><path d="M60 15 99 37v46L60 105 21 83V37z" stroke-width="2"/>'][i % 3];
  const words = stop.stamp.split(' '), lines = stop.stamp.length > 9 && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [stop.stamp], w = Math.max(...lines.map(l => l.length)), fs = Math.min(23, (i % 3 === 2 ? 122 : 150) / w), sub = { mumbai: 'INDIA', jersey: 'USA', newyork: 'USA' }[stop.world];
  return `<svg class="stamp ${cls}" viewBox="0 0 120 120" style="--c:${INK[i % 5]};--r:${[-11, 8, -6, 12, -9][i % 5]}deg" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4">${shape}</g>${lines.map((l, k) => `<text x="60" y="${(lines.length > 1 ? 51 : 63) + k * fs * .95}" font-size="${fs}">${esc(l)}</text>`).join('')}<text x="60" y="${lines.length > 1 ? 87 : 84}" font-size="10">${sub}</text></svg>`;
}
const certList = () => `<ul class="certs">${CERTS.map((c, i) => `<li><button data-cert="${i}"><img src="${c.img}" alt="" loading="lazy"><b>${esc(c.name)}</b><span>${esc(c.by)}, ${esc(c.when)}</span></button></li>`).join('')}</ul>`;
const skillList = () => SKILLS.map(([g, a]) => `<p class="sub" style="margin:14px 0 -6px">${esc(g)}</p>${chips(a)}`).join('');

export function card(stop, fresh, nextLabel) {
  const extra = { certs: certList, skills: skillList, contact: () => `<div class="links">${link(['Email me', 'mailto:' + ME.email], 'primary')}${ME.links.map(l => link(l)).join('')}</div><p class="tip">${esc(ME.email)}</p>`, gate: () => '<div class="links"><button class="btn primary" data-act="board">Board the plane</button></div>', path: () => '<div class="links"><button class="btn primary" data-act="ride">Take the PATH train</button></div>', resume: () => `<div class="links"><a class="btn primary" href="${RECRUITER}">Open Recruiter view</a><a class="btn" href="${ME.resume}" download>Download résumé</a></div>` }[stop.kind];
  $('#card').dataset.city = stop.world; $('#cardBody').innerHTML = `${stamp(stop, fresh ? 'new' : '')}<p class="meta">${esc(stop.place)}${stop.when ? `<br>${esc(stop.when)}` : ''}</p><h2 tabindex="-1">${esc(stop.title)}</h2>${stop.sub ? `<p class="sub">${esc(stop.sub)}</p>` : ''}${stop.img ? `<img class="photo" style="object-position:${stop.pos || 'center'}" src="${stop.img}" alt="${esc(stop.alt)}">` : ''}${stop.text.map(t => `<p>${esc(t)}</p>`).join('')}${stop.list ? `<ul class="points">${stop.list.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${stop.can ? `<ul class="points can">${stop.can.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${chips(stop.tags)}${stop.links ? `<div class="links">${stop.links.map(l => link(l)).join('')}</div>` : ''}${extra ? extra() : ''}${stop.tip ? `<p class="tip">${esc(stop.tip)}</p>` : ''}<div class="foot"><button class="btn ghost" data-act="close">Keep walking</button>${nextLabel ? `<button class="btn" data-act="next">Next: ${esc(nextLabel)}</button>` : ''}</div>`;
  $('#card').hidden = false; $('#cardBody').scrollTop = 0; const t = $('.tag'); t.style.animation = 'none'; t.offsetWidth; t.style.animation = ''; $('#cardBody h2').focus({ preventScroll: true });
}

export function placeCard(p, seen) {
  $('#card').dataset.city = p.w;
  $('#cardBody').innerHTML = `<p class="meta">${esc(p.where)}</p><h2 tabindex="-1">${esc(p.name)}</h2><ul class="stoplist">${p.stops.map(i => STOPS.find(s => s.id === i)).map(s => `<li><button data-go="${s.id}"><b>${esc(s.title)}</b><span>${esc(s.sub || s.place)}</span><i>${seen.has(s.id) ? 'Stamped' : 'Visit'}</i></button></li>`).join('')}</ul><div class="foot"><button class="btn ghost" data-act="map">Back to the map</button></div>`;
  $('#card').hidden = false; $('#cardBody').scrollTop = 0; $('#cardBody h2').focus({ preventScroll: true });
}
export function passport(seen) {
  const pg = (t, w) => `<section class="page" data-city="${w[0]}"><h3>${t}</h3><div class="stamps">${STOPS.filter(s => w.includes(s.world)).map(s => `<button data-go="${s.id}" class="${seen.has(s.id) ? '' : 'todo'}" aria-label="Go to ${esc(s.title)}${seen.has(s.id) ? ', visited' : ''}">${stamp(s)}<span>${esc(['about', 'gate', 'path', 'resume', 'contact'].includes(s.kind) ? s.stamp : s.title)}</span></button>`).join('')}</div></section>`;
  $('#passport').innerHTML = `<button class="btn small x" data-close>Close</button><div class="in"><h2>Passport</h2><p>${seen.size === STOPS.length ? 'Every page stamped. What a trip.' : `${seen.size} of ${STOPS.length} stamps collected. Pick any stamp to go straight there.`}</p><div class="pages">${pg('India', ['mumbai'])}${pg('United States', ['jersey', 'newyork'])}</div></div>`;
}

// Loading: a boarding-pass bar that fills as each city is built
export function progress(u, text) { $('#loadbar').style.setProperty('--u', u); if (text) $('#loadtext').textContent = text; $('#loading').hidden = u >= 1; }
// The 3D scene could not start, or stopped. The Recruiter view needs none of it.
export function unavailable(message = 'This browser can’t show the 3D world.', retry) {
  document.body.classList.remove('is-loading'); document.body.classList.add('no-3d'); $('#loading').hidden = true; $('#title').classList.remove('gone'); $('#title').inert = false; for (const q of ['card', 'hud', 'prompt', 'touch', 'help', 'pins', 'flight']) $('#' + q).hidden = true;
  $('.title-role').textContent = `${message} Everything is also on one page.`; const b = $('#start'); b.disabled = false; b.textContent = retry ? 'Reload the 3D world' : 'Open Recruiter view'; b.onclick = () => (retry ? location.reload() : (location.href = RECRUITER));
}
export function certificate(i) { const c = CERTS[i]; $('#photo').innerHTML = `<div class="bar"><div><b>${esc(c.name)}</b><br>${esc(c.by)}, ${esc(c.when)}</div><div class="row">${c.url ? link(['Verify', c.url]) : ''}<button class="btn" data-close>Close</button></div></div><img src="${c.img}" alt="Certificate: ${esc(c.name)}">`; $('#photo').showModal(); }

let tt; export const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400); };
