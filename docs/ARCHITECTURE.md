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
| `src/people.js`, `src/gait.data.js` | People: outfits, recorded walks and other movements, instanced drawing |
| `src/crowd.js` | How people move through a street: pavements, obstacles, each other, crossings, pauses |
| `src/route.js` | Routes for vehicles that turn corners: waypoints, rounded bends, speed limits, places to wait |
| `src/passage.js` | Changes of scene: camera moves, melting from one picture into the next, haze |
| `src/road.js` | Roads, kerbs, junctions, crossings, markings and traffic lights |
| `src/life.js` | Flocks of birds in the sky, leaves on the wind, dust in low sun |
| `src/wild.js` | Animals on the street: Mumbai's pigeons, Jersey City's gulls, Manhattan's rats |
| `src/kit.js` | Building blocks: paths, buildings, trees, water, sky, and the packing of geometry |
| `src/vehicles.js` | Every vehicle, its wheels and its light version |
| `src/materials.js`, `src/surfaces.js` | Surfaces, windows, foliage, haze, and the unpacking of the scanned textures |
| `src/facade.js` | Fronts of tall buildings: glass, frames, masonry and the rooms behind the windows |
| `src/cabin.js` | Vehicle windows: seats, passengers, and the street on the other side |
| `src/overview.js` | The world map |
| `src/mumbai.js`, `src/jersey.js`, `src/newyork.js` | The three cities |
| `src/us.js` | Pieces shared by the American cities: towers, roofs, the skylines, and the bridges, city blocks and bridge traffic used everywhere |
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

A corner takes 36 bytes: directions and colours are stored in 16 bits a number (`facing()` and `colour()` in `src/kit.js`). Facades have no underside, and no top where a roof covers it.

Every tile also has a lighter list of triangles over the same points, made by `lighter()` in `src/kit.js`. `detail()` in `src/main.js` switches to it a short way off, so round things lose corners only where they are a few pixels big. The wheels of a street are one instanced mesh for each kind of rim (`Wheels`), and so is all traffic on a bridge (`Crossing` in `src/us.js`). People have three levels of detail, two on a phone.

## Tall buildings
| Distance | What is drawn |
|---|---|
| The street | Modelled ground floors, doors, signs and trim. Above them, plain walls whose fronts come from `src/facade.js` |
| The blocks behind, and across the river | The same shader on simple towers: `skyscraper()` in `src/us.js` picks one of several outlines, and `rooftop()` puts machinery on top |
| The farthest rows | Pictures of towers on upright cards (`skyline()`), two triangles instead of sixty buildings |

A facade is a flat wall. The shader works out the mullions, spandrels, sills and piers, tints the glass, tilts every pane a little so reflections break up, and shows one of 32 photographed rooms behind each window, shifted with the viewpoint. `cell()` holds the size of a window for both the shader and the geometry, so a wall always has whole windows from corner to corner. Fine detail fades before it gets smaller than a pixel.

The cards stand at several distances and slide past each other as the camera moves. They are only used behind real buildings.

The room photographs and the skyline are not in the opening view. They load right after it (`pictures()` in `src/materials.js`), and a street waits for them.

## Bridges
`suspension()` and `deck()` in `src/us.js` build a bridge from end to end: a street on land, a ramp on piers, anchorages, towers, deck, and the same again on the other side. They return the line of the roadway, which `Crossing` uses to drive cars over it. Each end must be placed on land: `quarter()` lays a piece of land with blocks, streets and a sea wall.

## Loading
1. The page itself: HTML, styles, a picture of the opening view (`public/images/opening-*.webp`) and `src/start.js`. Start, mute and Recruiter view work from here on.
2. After the page has loaded, `src/main.js` and three.js arrive. The live view fades in over the picture. It shows light versions of the cities, made by the same city files with `map: true`.
3. A street is built the first time it is needed (`ready(id)` in `src/main.js`): Mumbai when you press Start, New York and then New Jersey during the flight, the tunnel when you reach the PATH stop. Fonts for signs, certificates and city sounds come with the street that uses them.

Visitors with data saving switched on get step 2 only when they press Start. On touch devices the city left behind is freed.

If the opening view changes, take new pictures of it: about 2.2:1 for `opening-wide.webp` and just under 4:5 for `opening-tall.webp`, without the interface.

## Changing scenes
Nothing cuts. `Passage` keeps the last picture of the old scene and melts it into the new one while the camera glides, so the work of switching happens behind a still picture. Going from the map to a street, the camera dives towards the place and arrives above the same spot. A jump along one street only melts. A caption at the bottom says where you are going. With reduced motion switched on there is only a short fade.

## Vehicles
A body is one smooth skin through outlines given in `MODELS` (`src/vehicles.js`). Windows, lamps, grilles and door gaps are patches that follow it. Vehicles of one kind share their geometry (`fleet()`).

Each has a light version with a third of the triangles or less, drawn from `FAR` metres on (44, or 30 on a phone, with two metres of play so it can't flicker). Wheels roll by the distance covered. A vehicle is not drawn while the camera is inside it. Traffic on bridges is never close, and uses one shape of about 140 triangles (`distant()`).

Most vehicles stay in a lane and keep their distance. Those with a `route` in `src/mumbai.js`, the auto-rickshaws, drive a closed line of waypoints with rounded corners. `Route` works out a speed for every point from how tight the bend is, so they brake before a corner. `drive()` looks ahead for red lights, vehicles, people and the cat, and waits at marked places before joining another road.

## Rendering
Each frame goes through these steps: scene in HDR, ambient occlusion and contact shadows, screen-space reflections, light shafts, bloom, then depth of field, enlargement to the size of the canvas, smoothing of hard edges (not on phones) and the film curve. Shading passes read a half-size picture of distance in metres, which is much cheaper than the full depth buffer. Sky and water are drawn last in the scene, so covered parts cost nothing. Water and Manhattan's wet avenue also use a real mirror pass. Brick, stone and paving use a height map (parallax), so their joints have depth without extra geometry.

When a street is first entered it is photographed once, all round, from the middle of the road (`reflect()` in `src/main.js`). Glass, cars and polished surfaces reflect that picture, so they show the street they stand in.

Windows at street level are flat panes too. Shops have stocked shelves and a counter, worked out in the shader. Homes and lobbies show the photographed rooms.

Water and glass are reflective but not refractive: nothing behind them is bent. Light shafts are a screen-space effect, not simulated volumes.

## The cat
The cat plans each paw step. A paw on the ground stays at one point in the world while the body moves over it, and the stride follows the distance the cat really covered. `watch()` in `src/main.js` chooses what it looks at. The shoulder blades rise as the weight passes over a front leg. Left alone it shifts its weight, looks round, sits after about 6 seconds, lies down after about 24 and falls asleep after about 52.

## People
The walks come from motion capture. `tools/make_gait.py` finds the cleanest single stride in each take, turns it onto the 17-bone skeleton in `src/body.js` and stores it as a few Fourier terms per joint, 14 KB for eight walks. When the clips are baked into a texture (`bakeClips()` in `src/people.js`), the body is moved over the foot that carries the weight, which gives the exact length of the stride. Walking speed sets the pace of the clip from that length, so feet do not slide. The vertex shader blends from walking to standing.

`src/crowd.js` moves them in street coordinates (along, across). Everything solid on the pavement is read from the same boxes the cat bumps into. People look a few steps ahead, keep right when they meet, fall in behind or pass when they follow, wait at the kerb for the walk signal, cross at crossings while cars hold, stop at shop windows or the railing, and sometimes stop to look at a cat that sits still. Colours of clothes, hair and skin are drawn for each person from the city's own range.

## Sound
One ambient piece plays everywhere, so two tracks can never overlap. It sinks and comes back when you arrive somewhere new. Over it, a street plays single faint sounds with long gaps: a distant road or a passing vehicle in Mumbai, a distant train or a rare siren in New Jersey and New York. `MUSIC` and `CITY` at the top of `src/sound.js` set how loud and how often. The only other sound is the meow, when the visitor asks for it.

Nothing plays or downloads before the first click, tap or key press. The music starts there, on the opening screen, and carries on into the cities. `mumbai.mp3` and `us.mp3` are fetched a few seconds after arriving in a city that uses them. The mute choice is remembered.

`python3 tools/make_audio.py` (needs numpy and FFmpeg) composes the music, synthesises the city sounds and writes `src/clips.js`. No recordings of streets or people are used.

## Performance
There are no quality levels. `src/quality.js` holds one visual target for desktop and one for touch devices. The canvas always has up to 2 pixels for each CSS pixel, so edges and text stay sharp. The scene behind it is drawn at up to 1.6 and enlarged with a sharp cubic filter.

The governor counts late frames over about a second and ignores the moments after a load. If a machine can't hold its frame rate, the scene gets a little smaller first. Then screen-space reflections stop, then edge smoothing and shadow detail are reduced, and only then does the scene shrink further. It climbs back when there is room.

Phones load half-size textures from `public/textures/small`, have a cat with fewer triangles and fur layers, show fewer pedestrians, redraw mirrors every other frame, and refresh shadows about 20 times a second. The opening view draws its shadows only once.

## When 3D is unavailable
If WebGL is missing or the graphics context is lost, the title screen stays up and links to the Recruiter view.

## Geography rules
- Auto-rickshaws appear only in Mumbai's suburban stretch. South Mumbai has taxis and BEST buses.
- Jersey City and Manhattan are separate places, each seen across the Hudson from the other. The bridge in the north is modelled on the George Washington Bridge, the one on the world map's East River side on the Brooklyn Bridge.
- Mumbai's cable-stayed bridge follows the sea link. It joins the suburb's shore to the skyline across the bay.
- Mumbai drives on the left, the American cities on the right.

## Textures
You only need these scripts to change the textures. Sources and licences are in `public/third-party-notices.txt`; everything is CC0.

| Script | Makes | Needs |
|---|---|---|
| `tools/make_surfaces.py` | `tone`, `bump` and `traits`: 15 scanned surfaces, one below the other. Greyscale, so one scan serves many colours | numpy, scipy, pillow |
| `tools/make_foliage.py` | `foliage`: broadleaf, palm, conifer and feathery leaves, composed from leaf scans | numpy, scipy, pillow |
| `tools/make_rooms.py` | `rooms`: 32 views cut from photographed interiors | numpy, pillow |
| `tools/make_skyline.mjs` | `skyline`: towers rendered from this project's own models | a browser, see the script |
| `tools/make_textures.py` | `cloud` | numpy, opencv-python |
| `tools/make_gait.py` | `src/gait.data.js` | numpy |
