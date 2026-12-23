# Near Miss

Find an asteroid, work out if it will hit, and push it away. Real orbits, played by hand.

**Play it: https://amogh-code.github.io/near-miss/**

![A small push, ten years early](shots/push.jpg)

Seven short chapters, one idea each, then a page that checks its own answers against published ones. Runs in the browser. No server, no account.

Built by Amogh Sai Krishnan. More at [All my cool projects](https://amogh-code.github.io/).

## How close is it?

| Check | Published | This page |
|---|---|---|
| 2026 PDC27 (NASA's practice asteroid), 12 years ahead | 293,067 km from Earth | 0.3 km off |
| 2024 PDC25 (practice asteroid), 17 years ahead | 4,007,782 km from Earth | 531 km off |
| Apophis, 13 April 2029 | 38,011 km | 0.1 km off |
| 2018 LA over Botswana | NASA fireball list | 6 km off |
| 2022 EB5 over the Norwegian Sea | NASA fireball list | 4 km off |
| 2008 TC3 over Sudan | NASA fireball list | 69 km off |
| Chelyabinsk burst height | about 30 km | 31 km |
| Window-breaking circle of 2026 PDC27 | 45 km | 67 km, too wide |

## Run it

Any static server works: `python3 -m http.server`, then open the address it prints. Tests: `npm test` (Node 20 or newer).

## Files

- `src/engine/` orbits, tracking, deflection, air burst, people. No page code, so it runs in Node too.
- `src/chapters/` one file per chapter. `src/ui/` the pen, the camera, the asteroid. `src/demo.js` plays it by itself.
- `data/` built once by `tools/`: planet positions, people, cities, coastlines, known asteroids.

## Credits

Planet positions: NASA/JPL DE440. Asteroids: NASA/JPL Small-Body Database. People: Kontur Population, CC BY 4.0. Cities: GeoNames, CC BY 4.0. Coastlines: Natural Earth. Typeface: B612, SIL Open Font License. 3D: three.js, MIT.

2026 PDC27 is made up. No known asteroid is on course to hit Earth.
