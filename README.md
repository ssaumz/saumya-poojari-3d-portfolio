# Saumya Poojari: 3D Portfolio

**Live site: [ssaumz.vercel.app](https://ssaumz.vercel.app)** · [Recruiter view](https://ssaumz.vercel.app/recruiter/)

My portfolio opens in a 3D world where you walk a small black cat from Mumbai to New Jersey and New York. The Recruiter view, one click away at the top right, has my education, experience, projects and skills on one fast page.

![The Recruiter view](docs/screenshots/recruiter-view.jpg)

| Page | What it is |
|---|---|
| [`/`](https://ssaumz.vercel.app/) | **The 3D world**: an overview map and a street-level play mode |
| [`/recruiter/`](https://ssaumz.vercel.app/recruiter/) | **Recruiter view**: the full portfolio. Plain HTML that never loads the 3D engine |
| [`/classic.html`](https://ssaumz.vercel.app/classic.html) | An earlier version of the portfolio, kept as it was |

## The 3D world

![The world overview](docs/screenshots/world.jpg)

- **World:** an aerial view of the whole journey. Pick any place to visit.
- **Play:** explore Mumbai, Jersey City and Manhattan on foot, fly from Mumbai to Newark, and ride the PATH train under the Hudson.
- **Passport:** each stop earns a stamp, and any stamp takes you straight there.
- **Projects where they belong:** TradoCompanion and InstaSecure in Mumbai, RU Student Assistant and Package Health Radar in New Jersey, TwoAnswers in New York.
- **Three cities, three characters:** each has its own typeface, colours and wildlife.
- **Quiet sound:** one calm ambient piece starts with your first click and plays throughout. Now and then there is distant traffic in Mumbai, or a far-off train or siren in New Jersey and New York. One button mutes everything.
- **Living streets:** traffic, trains, and people who wait for the light, step round each other and stop at shop windows. Pigeons in Mumbai, gulls and snow in Jersey City, wet roads and the odd rat in Manhattan.
- **A cat with habits:** its paws stay planted as it walks. It grooms, stretches, sniffs, stalks pigeons, purrs, and falls asleep if you leave it alone.
- **Works on phones and tablets:** on-screen stick, drag to look, pinch to zoom, and layouts for portrait and landscape.
- **One look for everyone:** there are no graphics settings. Slower machines quietly draw fewer pixels.
- **Opens straight away:** the page works at once, the 3D view arrives behind it, and each city loads when you get there.

| Mumbai | Jersey City |
|---|---|
| ![Mumbai](docs/screenshots/mumbai.jpg) | ![Jersey City](docs/screenshots/jersey-city.jpg) |
| **Manhattan** | **The crossing** |
| ![Manhattan](docs/screenshots/manhattan.jpg) | ![The flight](docs/screenshots/flight.jpg) |
| **The last window** | |
| ![Contact](docs/screenshots/contact.jpg) | |

## Tech stack

- [three.js](https://threejs.org) for 3D rendering, with custom GLSL shaders
- JavaScript (ES modules), HTML and CSS
- [Vite](https://vite.dev) for development and production builds
- Web Audio API, playing music and city sounds made for this site
- Python and FFmpeg, only for preparing textures, walks and sound files
- Free assets: surface scans, leaf scans and room photographs from [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com) (CC0), walks from the [CMU Motion Capture Database](http://mocap.cs.cmu.edu)

## Run it locally

You need [Node.js](https://nodejs.org) 22.12 or newer (20.19 or newer also works).

```bash
git clone https://github.com/ssaumz/saumya-poojari-3d-portfolio.git
cd saumya-poojari-3d-portfolio
npm install
npm run dev
```

The site opens at http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server with live reload |
| `npm run build` | Builds the production site into `dist/` |
| `npm run preview` | Serves the production build locally |

## Controls in the 3D world

| Key | Action |
|---|---|
| WASD or arrows | Walk |
| Shift | Run |
| Space | Jump, or skip the flight |
| E | Open a stop, or shoot the basketball |
| M | Meow |
| P | Passport |
| Drag, scroll | Look around, zoom |

On a touch screen, use the stick to walk, drag to look around and pinch to zoom.

## Update the content

All text, dates, links and skills are in [`src/data.js`](src/data.js). The 3D world and the Recruiter view both read it. The résumé download is `public/Saumya-Poojari-Resume.pdf`. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how the project fits together.

## Deploy

The live site at [ssaumz.vercel.app](https://ssaumz.vercel.app) is hosted on Vercel. To deploy your own copy, import the repository in [Vercel](https://vercel.com). It detects Vite and needs no settings. Any static host also works: upload the contents of `dist/`.

## Contact

[Portfolio](https://ssaumz.vercel.app) · [LinkedIn](https://www.linkedin.com/in/ssaumz) · [GitHub](https://github.com/ssaumz) · [saumyas.poojari@gmail.com](mailto:saumyas.poojari@gmail.com)

## License

The code is under the [MIT License](LICENSE). Licences for three.js and the fonts, and the credits for the scans, the motion capture and the cat’s meow, are in [`public/third-party-notices.txt`](public/third-party-notices.txt).
