// Bakes public/textures/skyline.webp: two rows of towers, photographed from far away with the site's own renderer.
// They stand in for the most distant blocks (see skyline() in src/us.js). Needs the dev server, Chrome and `npm i --no-save puppeteer-core`:
//   npx vite --port 5173 &   node tools/make_skyline.mjs [url] [out.png]
// The upper row fills 60 metres of height, the lower one 30: keep the top half of the picture and its last quarter, one below the other,
// shrink that to 1536 × 288 (public/textures) and 1024 × 192 (public/textures/small), and save both as webp.
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
const [url = 'http://localhost:5173/', out = 'skyline.png'] = process.argv.slice(2);
const br = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', protocolTimeout: 120000, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await br.newPage(); await p.setViewport({ width: 800, height: 500 }); await p.evaluateOnNewDocument(() => sessionStorage.setItem('cat-place', JSON.stringify(['newyork', 60, 0])));
await p.goto(url, { waitUntil: 'load' }); await p.click('#start'); await p.waitForFunction(() => window.dev?.S.mode === 'play' && !document.body.classList.contains('is-loading'), { timeout: 60000 }); await new Promise(r => setTimeout(r, 2000));
const png = await p.evaluate(async () => {
  const T = await import('/src/three.js'), { Builder, rng } = await import('/src/kit.js'), { skyscraper } = await import('/src/us.js'), { U } = await import('/src/materials.js'), R = dev.renderer; window.requestAnimationFrame = () => 0; await new Promise(r => setTimeout(r, 300));
  const W = 8192, H = 1024, canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H * 2; const g = canvas.getContext('2d'); U.mirror.value = 0; U.night.value = .8;
  for (const row of [0, 1]) {
    const r = rng(row ? 77 : 23), b = new Builder(), C = ['#8f8478', '#7a7470', '#a09080', '#6f7480', '#85807c', '#8a5f50'], M = ['farPunched', 'farPiers', 'farCurtain', 'farCurtain', 'farPunched', 'farCurtain', 'farRibbon'];
    for (let line = 0; line < 3; line++) for (let k = 0; k < 64; k++) { const x = -234 + k * 7.4 + r() * 3, hill = Math.exp(-(((x + 95) / 60) ** 2)) + 1.1 * Math.exp(-(((x - 70) / 75) ** 2)), w = 4 + r() * 3.4, h = row ? 5 + r() * 9 + hill * r() * 12 : 7 + r() * 9 + hill * (8 + r() * 32) * (r() < .8 ? .7 : 1.15); if (Math.abs(x) + w / 2 > 238) continue; b.at(x, 0, -line * 9, 0, () => skyscraper(b, w, Math.min(h, 55), w, M[Math.floor(r() * 7)], C[Math.floor(r() * 6)], r())); }
    b.halos = []; const city = b.build({ cast: false, glow: 1 }), S = new T.Scene(); S.add(city, new T.HemisphereLight('#9fb0c8', '#6a5a55', 1.5)); const sun = new T.DirectionalLight('#ffd2b0', 1.1); sun.position.set(-.6, .5, .8); S.add(sun); S.environment = dev.scene.environment; S.environmentIntensity = 1.2;
    const cam = new T.OrthographicCamera(-240, 240, 60, 0, 1, 400); cam.position.set(0, 0, 200); cam.layers.enableAll(); const rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 }); R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(S, cam); const a = new Uint16Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, a); R.setRenderTarget(null); rt.dispose();
    const im = g.createImageData(W, H), half = v => { const e = v >> 10 & 31, m = v & 1023; return (v & 32768 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m / 1024 * 2 ** -14); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, j = ((H - 1 - y) * W + x) * 4, al = Math.min(1, half(a[i + 3])); for (let c = 0; c < 3; c++) im.data[j + c] = 255 * Math.min(1, Math.max(0, half(a[i + c]) / Math.max(al, .01))) ** (1 / 2.2); im.data[j + 3] = al * 255; } g.putImageData(im, 0, row * H);
  }
  return canvas.toDataURL('image/png');
});
writeFileSync(out, Buffer.from(png.split(',')[1], 'base64')); await br.close();
