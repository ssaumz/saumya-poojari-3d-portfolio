// Unpacks the surface textures: three grey pictures (see tools/make_surfaces.py) become two texture arrays.
// scan: tone, roughness, saturation, height. bump: x and y of the normal. Works one layer at a time, so it needs little memory
export async function surfaces(at, picture, canvas) {
  const [tone, bump, traits] = await Promise.all(['tone', 'bump', 'traits'].map(n => picture(`${at}${n}.webp`))), w = tone.width, layers = tone.height / w, scan = new Uint8Array(w * w * layers * 4), nor = new Uint8Array(w * w * layers * 2), c = canvas(w * 6, w), g = c.getContext('2d', { willReadFrequently: true });
  for (let l = 0; l < layers; l++) {
    g.drawImage(tone, 0, l * w, w, w, 0, 0, w, w); g.drawImage(bump, 0, l * w, w * 2, w, w, 0, w * 2, w); for (let k = 0; k < 3; k++) g.drawImage(traits, k * w / 2, l * w / 2, w / 2, w / 2, w * (3 + k), 0, w, w);
    const P = g.getImageData(0, 0, w * 6, w).data, W = w * 4; for (let y = 0, i = l * w * w; y < w; y++) for (let x = 0; x < w; x++, i++) { const a = (y * w * 6 + x) * 4; scan[i * 4] = P[a]; nor[i * 2] = P[a + W]; nor[i * 2 + 1] = P[a + W * 2]; scan[i * 4 + 1] = P[a + W * 3]; scan[i * 4 + 2] = P[a + W * 4]; scan[i * 4 + 3] = P[a + W * 5]; }
  }
  return { scan, nor, w, layers };
}
