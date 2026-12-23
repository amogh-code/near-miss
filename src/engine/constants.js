// Units everywhere in the engine: kilometres, seconds, kilograms. Time is seconds of TDB after J2000.
export const DAY = 86400;
export const YEAR = 365.25 * DAY;
export const J2000 = 2451545;
export const AU = 149597870.7;
export const C_LIGHT = 299792.458;
export const G = 6.6743e-20;                       // km3 / kg / s2

// Gravity of each body (GM, km3/s2), from the JPL DE440 header.
export const GM = {
  sun: 132712440041.279419, mercury: 22031.868551, venus: 324858.592, earth: 398600.435507, moon: 4902.800118,
  mars: 42828.375816, jupiter: 126712764.1, saturn: 37940584.8418, uranus: 5794556.4, neptune: 6836527.10058,
  ceres: 62.6289, pallas: 13.665878, vesta: 17.288233,
};

export const R_EARTH = 6378.1366;                  // equator
export const R_POLE = 6356.7519;
export const R_MOON = 1737.4;
export const J2_EARTH = 1.08262545e-3;
export const OBLIQUITY = 84381.448 / 3600 * Math.PI / 180;
export const AIR_TOP = 100;                        // km, where "entry" is counted from

export const jdToT = jd => (jd - J2000) * DAY;
export const tToJd = t => t / DAY + J2000;

// TDB is ahead of UTC by leap seconds plus 32.184 s. Nobody can know future leap seconds, so the last value stays.
const LEAPS = [[2451179.5, 32], [2453736.5, 33], [2454832.5, 34], [2456109.5, 35], [2457204.5, 36], [2457754.5, 37]];
export function tdbMinusUtc(jd) {
  let s = 32;
  for (const [from, n] of LEAPS) if (jd >= from) s = n;
  return s + 32.184;
}
export const tFromDate = ms => { const jd = ms / 86400000 + 2440587.5; return jdToT(jd) + tdbMinusUtc(jd); };
export const dateFromT = t => { const jd = tToJd(t); return new Date((jd - 2440587.5) * 86400000 - tdbMinusUtc(jd) * 1000); };
