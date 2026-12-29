// Builds the portfolio page (the Recruiter view) as an HTML string from src/data.js. No 3D code or 3D assets are loaded here.
import { ME, INTRO, ABOUT, RESULT, SKILLS, EDUCATION, EXPERIENCE, PROJECTS, ACHIEVEMENTS, CERTS, FOCUS, AVAILABILITY } from '../data.js';
import { timeline, ring, steps } from './shapes.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ext = 'target="_blank" rel="noopener"', ROOT = '../', WORLD = ROOT; // this page sits in /recruiter/, the 3D world and all files one level up
const [LINKEDIN, GITHUB] = ME.links.map(l => l[1]), bare = u => u.replace(/^https?:\/\//, '').replace(/\/$/, '');
const resume = (c, t = 'Download résumé') => `<a class="${c}" href="${ROOT + ME.resume}" download="${ME.resume}">${t}</a>`;
const NAV = [['about', 'About'], ['experience', 'Experience'], ['projects', 'Projects'], ['skills', 'Skills'], ['contact', 'Contact']];
const nav = () => NAV.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('') + `<a href="${WORLD}">3D world</a>`;

const flow = a => a.map((t, i) => esc(i && /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)).join(', '); // a list read as one sentence
const tags = (a, label) => `<ul class="tags"${label ? ` aria-label="${label}"` : ''}>${a.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
const rows = a => a.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const section = (id, title, body, c = '') => `<section id="${id}" class="${c}" aria-labelledby="h-${id}"><div class="wrap"><h2 id="h-${id}">${title}</h2>${body}</div></section>`;
const EDU = Object.values(EDUCATION), JOBS = Object.values(EXPERIENCE), until = e => e.when.split(' – ').pop();

// The cards around the introduction. Each one is worked out from src/data.js
const shortKind = p => (p.links.some(l => l[0] === 'Live demo') ? 'Live' : 'Paper');
const hero = () => `<section class="hero" id="top" aria-labelledby="h-top"><div class="wrap">
  <div class="intro dark">
    <h1 id="h-top">${esc(ME.name)}</h1>
    <p class="role">${esc(ME.role)}</p>
    <p class="lead">${esc(INTRO)}</p>
    <div class="actions">${resume('btn main')}<a class="btn" href="#projects">View projects</a></div>
    <p class="quick"><a href="${GITHUB}" ${ext}>GitHub</a><a href="${LINKEDIN}" ${ext}>LinkedIn</a><a href="#contact">Contact me</a></p>
  </div>
  <div class="float left">
    <div class="tile when-tile"><h2>Study and work</h2>${timeline([...EDU.map(e => [e.short, e.when, 'study']), ...JOBS.map(e => [e.short, e.when, 'work'])], esc)}<p class="key"><span class="study">Education</span><span class="work">Experience</span></p></div>
    <dl class="tile pairs degree">${rows([[esc(EDU[0].school), esc(EDU[0].degree)], ['Completed', esc(until(EDU[0]))]])}</dl>
    <dl class="tile pairs">${rows([['Interests', flow(FOCUS.slice(0, 3))], ['Based in', esc(ME.location)]])}</dl>
  </div>
  <div class="float right">
    <div class="tile list-tile"><h2>Projects</h2><ul>${PROJECTS.map(p => `<li><a href="#p-${p.id}"><b>${esc(p.name)}</b><span class="${shortKind(p).toLowerCase()}">${shortKind(p)}</span></a></li>`).join('')}</ul></div>
    <div class="tile result"><div><h2>${esc(RESULT.title)}</h2><p>${esc(RESULT.text)}</p></div>${ring(RESULT.part, RESULT.value)}</div>
  </div>
</div></section>`;

const about = () => `<div class="about">
  <div class="story">${ABOUT.map(t => `<p>${esc(t)}</p>`).join('')}
    <dl class="facts">${rows([
      ['Location', esc(ME.location)],
      ['Email', `<a href="mailto:${ME.email}">${ME.email}</a>`],
      ['Target roles', esc(AVAILABILITY[1].replace(/ roles$/, ''))],
      ['Focus', flow(FOCUS)],
    ])}</dl>
  </div>
  <div class="side"><h3 class="label">Education</h3>${EDU.map(e => `<article class="card edu">
    <h4>${esc(e.school)}</h4><p class="at">${esc(e.degree)} | ${esc(until(e))}</p>
    <p class="mute">${esc(e.place)}<br>${esc(e.grade)}</p>${e.courses ? tags(e.courses, 'Coursework') : ''}${e.extra ? `<p class="mute">${esc(e.extra)}</p>` : ''}
  </article>`).join('')}</div>
</div>`;

const job = e => `<li><div class="when"><b>${esc(e.when)}</b><span>${esc(e.place)}</span></div>
  <article class="card"><h3>${esc(e.role)}</h3><p class="at">${esc(e.company)}${e.note ? `<span>${esc(e.note)}</span>` : ''}</p>
    <ul class="points">${e.points.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${tags(e.tech, 'Skills used')}</article></li>`;

const project = (p, i) => { const big = i < 2; return `<article class="card project${big ? ' big' : ''}" id="p-${p.id}">
  ${big ? `<a class="shot" href="${esc(p.links[0][1])}" ${ext} tabindex="-1" aria-hidden="true"><img src="${ROOT}images/projects/${p.id}.webp" alt="" width="1440" height="900" loading="lazy" decoding="async"></a>` : `<div class="shot">${steps(p.flow, `How ${p.name} works: ${p.flow.map(c => c.join(' and ')).join(', then ')}`, esc)}</div>`}
  <div class="in"><h3>${esc(p.name)}</h3><p class="at">${esc(p.label || p.kind)}${p.org ? `<span>${esc(p.org)}</span>` : ''}</p>
    <p>${esc(p.what)}</p>
    <h4 class="label">Key contribution</h4><p>${esc(p.did)}</p>${p.proof ? `<p class="proof">${esc(p.proof)}</p>` : ''}
    ${tags(p.tech, 'Technologies')}
    <p class="links">${p.links.map(([t, u], k) => `<a class="btn${k ? '' : ' main'}" href="${esc(u)}" ${ext} aria-label="${esc(p.name)}: ${esc(t)}">${esc(t)}</a>`).join('')}</p></div>
</article>`; };

// The four long groups first, two to a row, then the three short ones
const size = ([, a]) => (a.join('').length > 60 ? 0 : 1), skills = [...SKILLS].sort((a, b) => size(a) - size(b));

const credentials = () => `<div class="creds"><div class="card"><h3 class="label">Recognition</h3><ul class="rows">${ACHIEVEMENTS.map(a => `<li><a href="${esc(a.link[1])}" ${ext}>${esc(a.title)}</a><p>${esc(a.text)}</p></li>`).join('')}</ul></div>
  <div class="card"><h3 class="label">Certifications</h3><ul class="rows certs">${CERTS.map(q => `<li>${q.url ? `<a href="${esc(q.url)}" ${ext}>${esc(q.name)}</a>` : `<b>${esc(q.name)}</b>`}<span>${esc(q.by)}, ${esc(q.when)}</span></li>`).join('')}</ul></div></div>`;

const world = () => `<div class="world card"><a class="shot" href="${WORLD}" tabindex="-1" aria-hidden="true"><img src="${ROOT}images/projects/world.webp" alt="" width="1280" height="720" loading="lazy" decoding="async"></a>
  <div><p>This portfolio also has a world you can walk through. Guide a small black cat from Mumbai to New Jersey and New York, and find the same projects along the way.</p>
    <p class="mute">Built with three.js and custom shaders, with every model generated in code. It is optional: everything is on this page too.</p>
    <p class="links"><a class="btn main" href="${WORLD}">Explore the 3D world</a></p></div></div>`;

const contact = () => `<div class="contact dark"><div><p class="lead">I’m interested in ${esc(AVAILABILITY[1])}.</p><a class="email" href="mailto:${ME.email}">${ME.email}</a><div class="actions">${resume('btn main')}<a class="btn" href="mailto:${ME.email}">Email me</a></div></div>
  <dl class="glance">${rows([
    ['LinkedIn', `<a href="${LINKEDIN}" ${ext}>${bare(LINKEDIN)}</a>`],
    ['GitHub', `<a href="${GITHUB}" ${ext}>${bare(GITHUB)}</a>`],
    ['Location', esc(ME.location)],
  ])}</dl></div>`;

export function render() {
  const person = { '@context': 'https://schema.org', '@type': 'Person', name: ME.name, jobTitle: ME.role, url: ME.site, email: ME.email, sameAs: [LINKEDIN, GITHUB], alumniOf: EDU.map(e => e.school) };
  return `<a class="skip" href="#main">Skip to content</a>
<header class="bar dark"><div class="wrap">
  <a class="me" href="#top">${esc(ME.short)}</a>
  <nav class="wide" aria-label="Sections">${nav()}</nav>
  ${resume('btn main small', 'Résumé')}
  <details class="menu"><summary>Menu</summary><nav aria-label="Sections">${nav()}</nav></details>
</div></header>
<main id="main">
${hero()}
${section('about', 'About', about(), 'white')}
${section('experience', 'Experience', `<ol class="timeline">${JOBS.map(job).join('')}</ol>`)}
${section('projects', 'Projects', `<div class="projects">${PROJECTS.map(project).join('')}</div>`, 'white')}
${section('skills', 'Technical skills', `<div class="skills">${skills.map(([g, a]) => `<div class="card"><h3>${esc(g)}</h3>${tags(a)}</div>`).join('')}</div>`)}
${section('credentials', 'Recognition and certifications', credentials(), 'white')}
${section('interactive', 'The interactive version', world())}
${section('contact', 'Contact', contact(), 'last')}
</main>
<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>`;
}
