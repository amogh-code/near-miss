"""Builds the map data the page loads. Usage: build-world.py <kontur r6.gpkg> <nea.csv>
people.png  people per 0.1 degree square, as 8-bit log scale (Kontur Population, CC BY 4.0)
near-earth.bin  orbits of the known near-Earth asteroids (NASA/JPL small-body database)"""
import sys, sqlite3, struct, csv
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
gpkg, nea = sys.argv[1:3]

R = 20037508.342789244
grid = np.zeros((1800, 3600))
db = sqlite3.connect(gpkg)
lon, lat, pop = [], [], []
for g, p in db.execute('select geom, population from population'):
    env = (g[3] >> 1) & 7
    x0, x1, y0, y1 = struct.unpack_from('<4d', g, 8) if env else (0, 0, 0, 0)
    if not env:
        n = struct.unpack_from('<I', g, 8 + 9)[0]; pts = struct.unpack_from('<%dd' % (2 * n), g, 8 + 13)
        x0, x1, y0, y1 = min(pts[::2]), max(pts[::2]), min(pts[1::2]), max(pts[1::2])
    lon.append((x0 + x1) / 2); lat.append((y0 + y1) / 2); pop.append(p)
lon = np.array(lon) / R * 180; lat = np.degrees(2 * np.arctan(np.exp(np.array(lat) / R * np.pi)) - np.pi / 2); pop = np.array(pop, float)
print('people', pop.sum() / 1e9, 'billion in', len(pop), 'hexagons')
# share each hexagon between the squares it covers (3 x 3 points inside it)
for dx in (-.018, 0, .018):
    for dy in (-.018, 0, .018):
        np.add.at(grid, (np.clip(((90 - lat - dy) * 10).astype(int), 0, 1799), ((lon + dx + 180) * 10).astype(int) % 3600), pop / 9)
code = np.where(grid < .5, 0, np.clip(np.round(1 + 254 * np.log(np.maximum(grid, .5) / .5) / np.log(2e7)), 1, 255)).astype(np.uint8)
back = np.where(code == 0, 0, .5 * np.exp((code - 1.) / 254 * np.log(2e7)))
print('after rounding', back.sum() / 1e9, 'max square', grid.max())
Image.fromarray(code).save('data/people.png', optimize=True)

rows = [r for r in csv.DictReader(open(nea))]
def f(r, k): return float(r[k])
out = []
for r in rows:
    try: out.append((f(r, 'semi_major_axis_au'), f(r, 'eccentricity'), f(r, 'inclination_deg'), f(r, 'longitude_ascending_node_deg') % 360, f(r, 'argument_perihelion_deg') % 360, f(r, 'mean_anomaly_deg') % 360, float(r['absolute_magnitude_h'] or 25)))
    except ValueError: pass
a = np.array(out); a = a[a[:, 0] < 6]; order = np.argsort(a[:, 6]); a = a[order]
q = np.stack([a[:, 0] / 6, a[:, 1], a[:, 2] / 180, a[:, 3] / 360, a[:, 4] / 360, a[:, 5] / 360, (a[:, 6] - 8) / 27], 1)
np.clip(np.round(q * 65535), 0, 65535).astype('<u2').T.tofile('data/near-earth.bin'); print('asteroids', len(a), 'of', len(rows))
