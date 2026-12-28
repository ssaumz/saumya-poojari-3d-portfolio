# Saumya Poojari: 3D Portfolio

A playable 3D portfolio. Walk a small black cat through the places that shaped my career, from Mumbai to New Jersey and New York.

![The world overview](docs/screenshots/world.jpg)

## Features

- **World:** an aerial view of the whole journey. Pick any place to visit.
- **Play:** explore Mumbai, Jersey City and Manhattan on foot, fly a plane across the ocean, and ride the PATH train under the Hudson.
- **Recruiter view:** my experience, education, projects and skills on one printable page, always one click away.
- **Passport:** each stop earns a stamp, and any stamp takes you straight there.
- **Living streets:** traffic, pedestrians, trains, pigeons, falling snow and rain-wet roads.
- **Works on phones:** on-screen stick, jump and meow buttons.
- **Adapts to the device:** graphics quality steps down automatically on slower machines.

| Mumbai | Jersey City |
|---|---|
| ![Mumbai](docs/screenshots/mumbai.jpg) | ![Jersey City](docs/screenshots/jersey-city.jpg) |
| **Manhattan** | **The crossing** |
| ![Manhattan](docs/screenshots/manhattan.jpg) | ![The flight](docs/screenshots/flight.jpg) |
| **The last window** | **Recruiter view** |
| ![Contact](docs/screenshots/contact.jpg) | ![Recruiter view](docs/screenshots/recruiter-view.jpg) |

## Tech stack

- [three.js](https://threejs.org) for 3D rendering, with custom GLSL shaders
- JavaScript (ES modules), HTML and CSS
- [Vite](https://vite.dev) for development and production builds
- Web Audio API for sound
- Python, only for generating textures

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

## Controls

| Key | Action |
|---|---|
| WASD or arrows | Walk, or steer the plane |
| Shift | Run |
| Space | Jump |
| E | Open a stop, or shoot the basketball |
| M | Meow |
| P | Passport |
| Drag, scroll | Look around, zoom |

## Update the content

All text, dates, links and skills are in [`src/data.js`](src/data.js). See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how the project fits together.

## Deploy

Import the repository in [Vercel](https://vercel.com). It detects Vite and needs no settings. Any static host also works: upload the contents of `dist/`.

## Contact

[LinkedIn](https://www.linkedin.com/in/ssaumz) · [GitHub](https://github.com/ssaumz) · [saumyas.poojari@gmail.com](mailto:saumyas.poojari@gmail.com)

## License

The code is under the [MIT License](LICENSE). Licences for three.js and the fonts are in [`public/third-party-notices.txt`](public/third-party-notices.txt).
