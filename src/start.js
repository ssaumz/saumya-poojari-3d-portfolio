// The first code on the page, kept small so that everything on it answers straight away: the buttons, the sound, and the fetch of the 3D world.
import { inject } from '@vercel/analytics';
import { sound } from './sound.js';

inject(); // Vercel Web Analytics: counts page views

const $ = s => document.querySelector(s), early = { play: false };
// Browsers allow sound after the first click, tap or key anywhere on the page. That starts the music, which then plays on through every city
const wakers = ['pointerdown', 'pointerup', 'touchend', 'keydown'], first = e => { if (e.target.closest?.('#mute, a[href]')) return; sound.start(); for (const w of wakers) removeEventListener(w, first, true); }; for (const w of wakers) addEventListener(w, first, { capture: true, passive: true });
const label = on => { const b = $('#mute'); b.setAttribute('aria-pressed', !on); b.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on'); }; label(sound.on);
$('#mute').onclick = e => { label(sound.toggle()); sound.start(); e.currentTarget.blur(); };

let world; const open = () => (world ||= import('./main.js').then(m => m.boot(early)).catch(e => {
  console.error(e); $('#fade').classList.remove('on', 'busy'); if (document.body.classList.contains('no-3d')) return; if (early.failed) return early.failed();
  $('#title .title-role').textContent = 'The 3D world couldn’t load. Everything about my work is in the Recruiter view.'; $('#start').hidden = $('#loading').hidden = true;
}));
$('#start').onclick = () => { // works at any time. If the world is still on its way, the ticket shows how far it has come
  if (early.ready) return early.ready(); early.play = true; $('#fade').classList.add('on', 'busy'); open();
};
// The world is fetched once the page itself has been drawn. Visitors who asked their browser to save data get it when they press Start
const later = () => requestAnimationFrame(() => setTimeout(() => (navigator.connection?.saveData ? ($('#loading').hidden = true) : open())));
document.readyState === 'complete' ? later() : addEventListener('load', later, { once: true });
