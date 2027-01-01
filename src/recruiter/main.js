import { inject } from '@vercel/analytics';

inject(); // Vercel Web Analytics: counts page views

// Highlights the current section in the top bar and closes the phone menu. Everything else on this page is plain HTML and CSS.
const links = new Map([...document.querySelectorAll('.wide a[href^="#"]')].map(a => [a.hash.slice(1), a])), menu = document.querySelector('.menu');
const watch = new IntersectionObserver(entries => {
  for (const e of entries) for (const [id, a] of links) if (id === e.target.id) e.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
}, { rootMargin: '-40% 0px -59%' });
for (const id of links.keys()) watch.observe(document.getElementById(id));
menu.addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; });
addEventListener('click', e => { if (!menu.contains(e.target)) menu.open = false; });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.firstElementChild.focus(); } });
