"""Pack the JPL DE440 planet positions into one small file for the browser.

Needs: pip install numpy jplephem naif-de440 jpl-small-bodies-de441-n16
Usage: python build-ephemeris.py de440.bsp sb441-n16.bsp ../data/ephem.bin

Every body is refitted with Chebyshev polynomials that are as short as its own
accuracy target allows, then each coefficient is stored as a whole number of
"units" in as few bytes as it needs. Positions are km, ecliptic J2000.
"""
import json, struct, sys
import numpy as np
from jplephem.spk import SPK

T0, T1 = 2453005.5, 2475518.5          # 2004 to mid 2065
EPS = np.radians(84381.448 / 3600)     # obliquity that JPL uses for "ecliptic of J2000"
ROT = np.array([[1, 0, 0], [0, np.cos(EPS), np.sin(EPS)], [0, -np.sin(EPS), np.cos(EPS)]])

planets, small = SPK.open(sys.argv[1]), SPK.open(sys.argv[2])

# name: (accuracy in km, segment lengths to try in days)
BODIES = {
    'sun': (.02, (64, 128)), 'mercury': (1, (32, 48)), 'venus': (.5, (128, 256)),
    'earth': (.01, (16, 32)), 'moon': (.05, (8, 12)), 'mars': (.5, (128, 256)),
    'jupiter': (2, (512, 1024)), 'saturn': (5, (1024,)), 'uranus': (20, (1024,)), 'neptune': (50, (1024,)),
    'ceres': (50, (256, 512)), 'pallas': (50, (256, 512)), 'vesta': (50, (256, 512)),
}
SMALL = dict(ceres=2000001, pallas=2000002, vesta=2000004)
OUTER = dict(mars=4, jupiter=5, saturn=6, uranus=7, neptune=8)


def position(body, jd):
    p = lambda a, b: planets[a, b].compute(jd)[:3]
    if body == 'sun': xyz = p(0, 10)
    elif body == 'mercury': xyz = p(0, 1) + p(1, 199)
    elif body == 'venus': xyz = p(0, 2) + p(2, 299)
    elif body == 'earth': xyz = p(0, 3) + p(3, 399)
    elif body == 'moon': xyz = p(3, 301) - p(3, 399)          # seen from Earth
    elif body in SMALL:
        part = next(g for g in small.segments if g.target == SMALL[body] and g.start_jd <= T0 < g.end_jd)
        xyz = part.compute(jd)[:3] + p(0, 10)
    else: xyz = p(0, OUTER[body])
    return ROT @ xyz


def fit(body, start, days, degree):
    m = degree + 8
    x = np.cos(np.pi * (np.arange(m) + .5) / m)
    return np.polynomial.chebyshev.chebfit(x, position(body, start + (x + 1) * days / 2).T, degree)


header, payload = {'t0': T0, 't1': T1, 'bodies': {}}, b''
for body, (tol, lengths) in BODIES.items():
    best = None
    for days in lengths:
        n = int(np.ceil((T1 - T0) / days))
        starts = T0 + days * np.arange(n)
        for degree in range(4, 28):
            check = np.linspace(-1, 1, 41)
            probe = starts[:: max(1, n // 60)]
            err = max(np.abs(np.polynomial.chebyshev.chebval(check, fit(body, s, days, degree)) - position(body, s + (check + 1) * days / 2)).max() for s in probe)
            if err < tol * .8: break
        c = np.array([fit(body, s, days, degree) for s in starts])          # segment, power, axis
        unit = tol / 12
        q = np.rint(c / unit).astype(np.int64)
        width = [[int(np.ceil((np.log2(np.abs(q[:, k, a]).max() + 1) + 1) / 8)) for k in range(degree + 1)] for a in range(3)]
        size = n * sum(map(sum, width))
        if best is None or size < best[0]: best = (size, days, degree, unit, width, q, err)
    size, days, degree, unit, width, q, err = best
    header['bodies'][body] = dict(days=days, degree=degree, count=len(q), unit=unit, width=width, offset=len(payload))
    for a in range(3):
        for k in range(degree + 1):
            w = width[a][k]
            payload += q[:, k, a].astype('<i8').view(np.uint8).reshape(-1, 8)[:, :w].tobytes()
    print(f'{body:8} {size:7} bytes  {days:4} days, degree {degree}, off by at most {err:.3f} km')

head = json.dumps(header, separators=(',', ':')).encode()
head += b' ' * (-(len(head) + 4) % 8)
open(sys.argv[3], 'wb').write(struct.pack('<I', len(head)) + head + payload)
print('total', len(head) + len(payload) + 4)
