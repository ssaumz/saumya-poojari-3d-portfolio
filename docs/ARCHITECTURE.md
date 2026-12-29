# Architecture

The site is plain JavaScript modules, built with Vite. There is no framework and no backend.

| URL | Source | What it is |
|---|---|---|
| `/` | `index.html`, `src/start.js`, `src/main.js` | The 3D world |
| `/recruiter/` | `recruiter/index.html`, `src/recruiter/` | The Recruiter view |

| File | Role |
|---|---|
| `src/data.js` | All résumé content. The 3D world and Recruiter view both read it |
| `src/recruiter/` | The Recruiter view: `render.js` (HTML), `shapes.js` (timeline, ring and step diagrams, drawn as SVG), `style.css`, `main.js` (menu and active section) |
| `src/start.js` | The first script on the page: Start, mute, the music, and the fetch of everything else |
| `src/main.js` | Loading of the cities, game loop, controls, camera, modes, the flight sequence |
| `src/ui.js` | Cards, passport, loading and error states |
| `src/quality.js` | The one visual target, and the resolution control that holds the frame rate |
| `src/pace.js` | Splits long work into short steps, so the page stays responsive while a city is built |
| `src/prep.js`, `src/prep.worker.js` | A web worker that grows the cat and unpacks textures |
| `src/pipeline.js` | Everything that happens to the image after the scene is drawn |
| `src/cat.js`, `src/cat.shape.js` | The cat: fur, eyes, rig and procedural animation, and the shape of its body |
| `src/sdf.js`, `src/body.js`, `src/tailor.worker.js` | Smooth bodies for the cat and people, built from distance fields; people are built in a web worker |
| `src/people.js` | Pedestrians: outfits, walk cycles, instanced drawing |
| `src/road.js` | Roads, kerbs, junctions, crossings, markings and traffic lights |
| `src/life.js` | Flocks of birds in the sky |
| `src/wild.js` | Animals on the street: Mumbai's pigeons, Jersey City's gulls, Manhattan's rats |
| `src/kit.js` | Building blocks: paths, buildings, trees, vehicles, water, sky |
| `src/materials.js` | Surfaces, facades, windows, foliage, haze |
| `src/overview.js` | The world map |
| `src/mumbai.js`, `src/jersey.js`, `src/newyork.js` | The three cities |
| `src/us.js` | Pieces shared by the two American cities |
| `src/flight.js`, `src/plane.js` | The flight, the PATH ride, the airliner |
| `src/sound.js`, `src/clips.js` | Music and city sounds, and the position of each clip in its file |

## Recruiter view
`src/recruiter/render.js` turns `src/data.js` into HTML. A small plugin in `vite.config.js` runs it during the build, so the page is complete before any script loads. It shares no code with the 3D world except the data. Its colours, lettering and buttons are the ones on the opening screen of the 3D world: near-black, marigold, white, cream and brick, with Playfair Display for headings and Mukta for text. The picture behind the introduction is that opening view.

The cards around the introduction are worked out from the same data: the timeline from the dates in `EDUCATION` and `EXPERIENCE`, the project list from `PROJECTS`, and the ring from `RESULT`. Projects without a screenshot get a small diagram from their `flow`.

## City identity
| City | Headings on the page | Signs in the street | Accent |
|---|---|---|---|
| Mumbai | Playfair Display | Yatra One | Marigold, brick red |
| New Jersey | Jost | Jost | Teal, slate |
| New York | Abril Fatface | Abril Fatface | Taxi yellow, near-black |

Playfair Display also sets my name and the opening screen.

Body text in the 3D world is Mukta. `document.body.dataset.city` picks the set for the page (`src/styles/style.css`). `FACE` picks it for signs inside the 3D scene (`src/kit.js`).

## Projects and cities
Each project has one `world` in `src/data.js`. Its stop, card, passport page and map entry all follow from that.

## 3D models
Every model is built in code, so there are no `.glb` or `.gltf` files. Static geometry is merged into a few dozen tiles per street, and one material picks each surface's texture. All small signs of a street share one picture. Objects are sorted by size: small ones are hidden in the distance, sooner on a phone (`REACH` in `src/kit.js`).

## Loading
1. The page itself: HTML, styles, a picture of the opening view (`public/images/opening-*.webp`) and `src/start.js`. Start, mute and Recruiter view work from here on.
2. After the page has loaded, `src/main.js` and three.js arrive. The live view fades in over the picture. It shows light versions of the cities, made by the same city files with `map: true`.
3. A street is built the first time it is needed (`ready(id)` in `src/main.js`): Mumbai when you press Start, New York and then New Jersey during the flight, the tunnel when you reach the PATH stop. Fonts for signs, certificates and city sounds come with the street that uses them.

Visitors with data saving switched on get step 2 only when they press Start. On touch devices the city left behind is freed.

If the opening view changes, take new pictures of it: about 2.2:1 for `opening-wide.webp` and just under 4:5 for `opening-tall.webp`, without the interface.

## Rendering
Each frame goes through these steps: scene in HDR, ambient occlusion and contact shadows, screen-space reflections, light shafts, bloom, then depth of field, enlargement to the size of the canvas and the film curve. Sky and water are drawn last in the scene, so covered parts cost nothing. Water and Manhattan's wet avenue also use a real mirror pass. Brick, stone and paving use a height map (parallax), so their joints have depth without extra geometry.

Water and glass are reflective but not refractive: nothing behind them is bent. Light shafts are a screen-space effect, not simulated volumes.

## The cat
The cat plans each paw step. A paw on the ground stays at one point in the world while the body moves over it, and the stride follows the distance the cat really covered. `watch()` in `src/main.js` chooses what it looks at.

## Sound
One ambient piece plays everywhere, so two tracks can never overlap. It sinks and comes back when you arrive somewhere new. Over it, a street plays single faint sounds with long gaps: a distant road or a passing vehicle in Mumbai, a distant train or a rare siren in New Jersey and New York. `MUSIC` and `CITY` at the top of `src/sound.js` set how loud and how often. The only other sound is the meow, when the visitor asks for it.

Nothing plays or downloads before the first click, tap or key press. The music starts there, on the opening screen, and carries on into the cities. `mumbai.mp3` and `us.mp3` are fetched a few seconds after arriving in a city that uses them. The mute choice is remembered.

`python3 tools/make_audio.py` (needs numpy and FFmpeg) composes the music, synthesises the city sounds and writes `src/clips.js`. No recordings of streets or people are used.

## Performance
There are no quality levels. `src/quality.js` holds one visual target for desktop and one for touch devices. The canvas always has up to 2 pixels for each CSS pixel, so edges and text stay sharp. The scene behind it is drawn at up to 1.6 and enlarged with a sharp cubic filter.

If a machine can't hold its frame rate, the scene gets a little smaller first. Then screen-space reflections stop, then edge smoothing and shadow detail are reduced, and only then does the scene shrink further. It climbs back when there is room.

Phones load half-size textures from `public/textures/small`, have a cat with fewer triangles and fur layers, show fewer pedestrians, redraw mirrors every other frame, and refresh shadows about 20 times a second. The opening view draws its shadows only once.

## When 3D is unavailable
If WebGL is missing or the graphics context is lost, the title screen stays up and links to the Recruiter view.

## Geography rules
- Auto-rickshaws appear only in Mumbai's suburban stretch. South Mumbai has taxis and BEST buses.
- Jersey City and Manhattan are separate places, each seen across the Hudson from the other.

## Textures
`public/textures` is generated by `python3 tools/make_textures.py` (needs numpy, scipy, opencv-python and cairocffi). You only need to run it to change the textures.
