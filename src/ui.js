import { ME, SKILLS, CERTS, STOPS } from './data.js';
export const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const INK = ['#7a2fa8', '#c4183a', '#1f7a6e', '#2b4a9a', '#a8481a'];
const ext = u => (u.startsWith('mailto:') ? '' : ' target="_blank" rel="noopener"');
const link = ([t, u], c = '') => `<a class="btn ${c}" href="${esc(u)}"${ext(u)}>${esc(t)}</a>`;
const chips = a => (a?.length ? `<ul class="chips">${a.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '');

export function stamp(stop, cls = '') {
  const i = STOPS.indexOf(stop), shape = ['<circle cx="60" cy="60" r="54"/><circle cx="60" cy="60" r="46" stroke-width="2"/>', '<rect x="6" y="22" width="108" height="76" rx="8"/><rect x="13" y="29" width="94" height="62" rx="4" stroke-width="2"/>', '<path d="M60 5 108 32v56L60 115 12 88V32z"/><path d="M60 15 99 37v46L60 105 21 83V37z" stroke-width="2"/>'][i % 3];
  const words = stop.stamp.split(' '), lines = stop.stamp.length > 9 && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [stop.stamp], w = Math.max(...lines.map(l => l.length)), fs = Math.min(23, (i % 3 === 2 ? 122 : 150) / w), sub = { mumbai: 'INDIA', flight: 'IN TRANSIT', jersey: 'USA', newyork: 'USA' }[stop.world];
  return `<svg class="stamp ${cls}" viewBox="0 0 120 120" style="--c:${INK[i % 5]};--r:${[-11, 8, -6, 12, -9][i % 5]}deg" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4">${shape}</g>${lines.map((l, k) => `<text x="60" y="${(lines.length > 1 ? 51 : 63) + k * fs * .95}" font-size="${fs}">${esc(l)}</text>`).join('')}<text x="60" y="${lines.length > 1 ? 87 : 84}" font-size="10">${sub}</text></svg>`;
}
const certList = () => `<ul class="certs">${CERTS.map((c, i) => `<li><button data-cert="${i}"><img src="${c.img}" alt="" loading="lazy"><b>${esc(c.name)}</b><span>${esc(c.by)}, ${esc(c.when)}</span></button></li>`).join('')}</ul>`;
const skillList = () => SKILLS.map(([g, a]) => `<p class="sub" style="margin:14px 0 -6px">${esc(g)}</p>${chips(a)}`).join('');

export function card(stop, fresh, nextLabel) {
  const extra = { certs: certList, skills: skillList, contact: () => `<div class="links">${link(['Email me', 'mailto:' + ME.email], 'primary')}${ME.links.map(l => link(l)).join('')}</div><p class="tip">${esc(ME.email)}</p>`, gate: () => '<div class="links"><button class="btn primary" data-act="board">Board the plane</button></div>', path: () => '<div class="links"><button class="btn primary" data-act="ride">Take the PATH train</button></div>', resume: () => '<div class="links"><button class="btn primary" data-open="resume">Open the résumé</button></div>' }[stop.kind];
  $('#cardBody').innerHTML = `${stamp(stop, fresh ? 'new' : '')}<p class="meta">${esc(stop.place)}${stop.when ? `<br>${esc(stop.when)}` : ''}</p><h2 tabindex="-1">${esc(stop.title)}</h2>${stop.sub ? `<p class="sub">${esc(stop.sub)}</p>` : ''}${stop.img ? `<img class="photo" style="object-position:${stop.pos || 'center'}" src="${stop.img}" alt="${esc(stop.alt)}">` : ''}${stop.text.map(t => `<p>${esc(t)}</p>`).join('')}${chips(stop.tags)}${stop.links ? `<div class="links">${stop.links.map(l => link(l)).join('')}</div>` : ''}${extra ? extra() : ''}${stop.tip ? `<p class="tip">${esc(stop.tip)}</p>` : ''}<div class="foot"><button class="btn ghost" data-act="close">Keep walking</button>${nextLabel ? `<button class="btn" data-act="next">Next: ${esc(nextLabel)}</button>` : ''}</div>`;
  $('#card').hidden = false; $('#cardBody').scrollTop = 0; const t = $('.tag'); t.style.animation = 'none'; t.offsetWidth; t.style.animation = ''; $('#cardBody h2').focus({ preventScroll: true });
}

export function placeCard(p, seen) {
  $('#cardBody').innerHTML = `<p class="meta">${esc(p.where)}</p><h2 tabindex="-1">${esc(p.name)}</h2><ul class="stoplist">${p.stops.map(i => STOPS.find(s => s.id === i)).map(s => `<li><button data-go="${s.id}"><b>${esc(s.title)}</b><span>${esc(s.sub || s.place)}</span><i>${seen.has(s.id) ? 'Stamped' : 'Visit'}</i></button></li>`).join('')}</ul><div class="foot"><button class="btn ghost" data-act="map">Back to the map</button></div>`;
  $('#card').hidden = false; $('#cardBody').scrollTop = 0; $('#cardBody h2').focus({ preventScroll: true });
}
export function passport(seen) {
  const pg = (t, w) => `<section class="page"><h3>${t}</h3><div class="stamps">${STOPS.filter(s => w.includes(s.world)).map(s => `<button data-go="${s.id}" class="${seen.has(s.id) ? '' : 'todo'}" aria-label="Go to ${esc(s.title)}${seen.has(s.id) ? ', visited' : ''}">${stamp(s)}<span>${esc(['about', 'gate', 'path', 'flight', 'resume', 'contact'].includes(s.kind) ? s.stamp : s.title)}</span></button>`).join('')}</div></section>`;
  $('#passport').innerHTML = `<button class="btn small x" data-close>Close</button><div class="in"><h2>Passport</h2><p>${seen.size === STOPS.length ? 'Every page stamped. What a trip.' : `${seen.size} of ${STOPS.length} stamps collected. Pick any stamp to go straight there.`}</p><div class="pages">${pg('India', ['mumbai', 'flight'])}${pg('United States', ['jersey', 'newyork'])}</div></div>`;
}

export function resume() {
  const by = (k, sort) => STOPS.filter(s => s.kind === k).sort(sort || (() => 0)).map(s => `<article><div class="w">${esc(s.when || '')}</div><div><h4>${esc(s.title)}</h4><p class="sub">${esc(s.sub || '')}</p>${(s.cv || s.text).map(t => `<p>${esc(t)}</p>`).join('')}${chips(s.tags)}${s.links ? `<p class="lk" style="margin-top:8px">${s.links.map(([t, u]) => `<a href="${esc(u)}"${ext(u)}>${esc(t)}</a>`).join('')}</p>` : ''}</div></article>`).join('');
  const rev = (a, b) => STOPS.indexOf(b) - STOPS.indexOf(a);
  $('#resume').innerHTML = `<button class="btn small x" data-close>Close</button><div class="in"><h2>${esc(ME.name)}</h2><p class="lead">${esc(ME.line)}</p><p class="lk"><a href="mailto:${ME.email}">${ME.email}</a>${ME.links.slice(0, 2).map(([t, u]) => `<a href="${u}"${ext(u)}>${t}</a>`).join('')}</p>
  <h3>Experience</h3>${by('experience', rev)}<h3>Education</h3>${by('education', rev)}<h3>Projects</h3>${by('project', rev)}<h3>Skills</h3>${SKILLS.map(([g, a]) => `<article><div class="w">${esc(g)}</div><div>${a.map(esc).join(', ')}</div></article>`).join('')}<h3>Certificates</h3>${CERTS.map((c, i) => `<article><div class="w">${esc(c.when)}</div><div><h4>${esc(c.name)}</h4><p>${esc(c.by)}. <a href="${c.url || c.img}" ${c.url ? ext(c.url) : `data-cert="${i}"`}>${c.url ? 'See credential' : 'See certificate'}</a></p></div></article>`).join('')}
  <div class="row noprint" style="margin-top:34px"><button class="btn primary" data-act="print">Print or save as PDF</button><a class="btn" href="classic.html">Classic portfolio</a></div></div>`;
}
export function certificate(i) { const c = CERTS[i]; $('#photo').innerHTML = `<div class="bar"><div><b>${esc(c.name)}</b><br>${esc(c.by)}, ${esc(c.when)}</div><div class="row">${c.url ? link(['Verify', c.url]) : ''}<button class="btn" data-close>Close</button></div></div><img src="${c.img}" alt="Certificate: ${esc(c.name)}">`; $('#photo').showModal(); }

let tt; export const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400); };
