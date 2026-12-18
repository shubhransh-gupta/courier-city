/**
 * Courier City — Varanasi (वाराणसी · Kashi Ghats)
 * Kashi Vishwanath Golden Spire, Dashashwamedh Ghat, Ganga Aarti, Sarnath Stupa & BHU.
 */
import lucknowCity from "./lucknow.js";
import { w as wrapX, af as Ts } from "./preload-helper-CCnR14CO.js";
import { b as buildTerrain } from "./ground-VheAI4Mv.js";

const LT = 2 * Math.PI * 240;

const V = {
  sandstone: 0xd6b083,
  saffron: 0xd96b27,
  terracotta: 0xa84329,
  gold: 0xf0be3c,
  cream: 0xf5ead5,
  darkWood: 0x4d311f,
  asphalt: 0x504c48,
  ganga: 0x2a5c6b,
  diya: 0xffc845,
  laneYellow: 0xf5b82e,
  bark: 0x5a4231,
  leaf: 0x4a783d
};

const stations = [
  { id: "dashashwamedh", x: 0, en: "DASHASHWAMEDH GHAT", label: "Dashashwamedh Ghat", hi: "दशाश्वमेध घाट", code: "DSMG" },
  { id: "vishwanath", x: 251, en: "KASHI VISHWANATH", label: "Kashi Vishwanath", hi: "काशी विश्वनाथ", code: "KSVW" },
  { id: "assi", x: 502, en: "ASSI GHAT", label: "Assi Ghat", hi: "अस्सी घाट", code: "ASSI" },
  { id: "sarnath", x: -251, en: "SARNATH STUPA", label: "Sarnath Stupa", hi: "सारनाथ स्तूप", code: "SRNT" },
  { id: "bhu", x: -502, en: "BHU GATE", label: "BHU Gate", hi: "काशी हिंदू विश्वविद्यालय", code: "BHUG" }
];

function terrainH(x, z) {
  if (Math.abs(z - 17) < 7.2) return 0.0; // Flat road corridor for Pa traffic (y = 0.05)
  if (z < -6) return -2.2; // Deep Ganga riverbed below water.level = -1.0
  if (z < 6) return -0.9 + (z + 6) * 0.1; // Stepped ghats descending into water
  return 0.25;
}

function groundColor(x, z) {
  if (z < -6) return V.ganga;
  if (z < 8) return V.sandstone;
  if (z >= 10 && z <= 24) return V.asphalt;
  return 0xb8966e;
}

function zoneAt(x) {
  let best = stations[0];
  let bestD = Infinity;
  for (const s of stations) {
    const d = Math.abs(wrapX(x - s.x));
    if (d < bestD) { bestD = d; best = s; }
  }
  return { deva: best.hi, latin: best.label };
}

function buildRoads(b) {
  for (let x = -LT / 2; x < LT / 2; x += 24) {
    b.box(x, 0.01, 17, 24.4, 0.02, 14, V.asphalt, { solid: false, floor: true });
    b.box(x, 0.035, 17, 10, 0.01, 0.35, V.laneYellow, { bucket: "noshadow" });
  }
}

function buildGhatsAndAarti(b) {
  let idx = 0;
  for (let x = -LT / 2; x < LT / 2; x += 20, idx++) {
    // Stepped stone ghats descending into the Ganga (below water.level = -1.0)
    for (let s = 0; s < 5; s++) {
      b.box(x, 0.2 - s * 0.36, 6.5 - s * 2.6, 20.2, 0.42, 2.8, V.sandstone);
    }
    // Evening Ganga Aarti glowing diya lamps
    if (idx % 2 === 0) {
      b.box(x, -0.4, -2.5, 1.2, 1.2, 1.2, V.diya);
      // Moored wooden boat resting on Ganga water (-1.0)
      b.box(x + 6, -0.95, -14, 7.5, 0.9, 2.2, V.darkWood);
    }
  }
}

function buildKashiVishwanath(b) {
  const vx = 251, vz = 40;
  b.box(vx, 0.4, vz, 36, 2.0, 26, V.sandstone);
  b.box(vx, 2.4, vz, 28, 12, 20, V.saffron);
  // Twin iconic golden shikharas
  for (const dx of [-7, 7]) {
    b.cyl(vx + dx, 14.4, vz, 4.5, 9.0, V.gold);
    b.put(Ts.dome(12), vx + dx, 23.4, vz, 9.0, 21.2, 9.0, V.gold);
    b.cyl(vx + dx, 34.0, vz, 0.3, 4.0, V.diya);
  }
}

function buildSarnathStupa(b) {
  const sx = -251, sz = 44;
  b.box(sx, 0.4, sz, 44, 1.4, 30, V.cream);
  // Dhamek Stupa monumental cylinder + dome
  b.cyl(sx, 1.8, sz, 11.5, 16, V.terracotta);
  b.put(Ts.dome(12), sx, 17.8, sz, 23.0, 20.4, 23.0, V.sandstone);
  b.cyl(sx, 28.0, sz, 0.5, 4.0, V.gold);
}

function buildVaranasiFill(b) {
  const forestColors = [V.leaf, 0x355e2e, 0x4f7f3f, 0xd8a832, 0xd96b27];

  for (let x = -LT / 2 + 8; x <= LT / 2 - 8; x += 18) {
    const wx = wrapX(x);
    if (stations.some(s => Math.abs(wrapX(wx - s.x)) < 32)) continue;
    const seed = Math.abs(Math.sin(wx * 0.17));
    const h = 14 + Math.floor(seed * 26);
    b.box(wx, 0.4, 38 + seed * 8, 12.5, h, 11, seed > 0.5 ? V.saffron : V.sandstone);
    b.box(wx, 0.4 + h, 38 + seed * 8, 13.2, 0.8, 11.8, V.terracotta);
    if (seed > 0.55) {
      b.put(Ts.dome(12), wx, 1.2 + h, 38 + seed * 8, 6.0, 8.0, 6.0, V.gold);
    }
    b.cyl(wx, 0.4, 25.5, 0.24, 5.0, V.bark);
    b.put(Ts.blob(1), wx, 5.4, 25.5, 5.8, 4.6, 5.8, V.leaf);
  }

  // Dense lush forest belt on south side (z = 58..112) and opposite Ganga bank (z = -38..-96)
  for (let x = -LT / 2; x < LT / 2; x += 15) {
    const wx = wrapX(x);
    for (const zBand of [60, 74, 88, 102, -40, -56, -72, -88]) {
      const tx = wrapX(wx + Math.sin(wx * 0.25 + zBand * 0.19) * 3.8);
      const tz = zBand + Math.cos(wx * 0.19 + zBand * 0.23) * 3.4;
      const scale = 0.9 + Math.abs(Math.sin(tx * 0.12 + tz * 0.16)) * 0.9;
      const col = forestColors[Math.abs(Math.floor(tx + tz)) % forestColors.length];
      b.cyl(tx, 0.2, tz, 0.32 * scale, 5.0 * scale, V.bark);
      b.put(Ts.blob(1), tx, 5.0 * scale, tz, 7.6 * scale, 6.0 * scale, 7.6 * scale, col);
    }
  }
}

const varanasiCity = {
  ...lucknowCity,
  id: "varanasi",
  name: "Varanasi",
  script: "वाराणसी",
  lang: "hi",
  accent: "#d96b27",
  line: "Kashi Ganga Ghats & Sarnath Loop",
  season: "November. Dev Deepawali twilight along the Ganga: glowing diyas on Dashashwamedh Ghat, golden shikharas of Kashi Vishwanath, temple bells echoing over the river.",
  terrainH,
  zoneAt,
  stations,
  districts: [
    ["terrain", "Carving the sacred Ganga ghats", async () => ({
      build: (b) => { buildTerrain(b, terrainH, groundColor); buildRoads(b); buildGhatsAndAarti(b); }
    })],
    ["vishwanath", "Gilding Kashi Vishwanath shikharas", async () => ({ build: (b) => buildKashiVishwanath(b) })],
    ["sarnath", "Raising Dhamek Stupa at Sarnath", async () => ({ build: (b) => buildSarnathStupa(b) })],
    ["fill", "Building ancient Kashi lanes & riverfront havelis", async () => ({ build: (b) => buildVaranasiFill(b) })]
  ],
  start: { x: 0, z: 23.0, yaw: 0, pitch: 0.08 },
  water: { level: -1.0 },
  preview: {
    land: 0xb8966e,
    city: [0xd96b27, 0xd6b083, 0xa84329, 0xf0be3c, 0xf5ead5],
    trees: [0x4a783d, 0x355e2e, 0xf5cc25],
    hill: 0x9c7b58,
    water: 0x2a5c6b,
    line: 0xd96b27
  },
  fpsPoses: [
    ["dashashwamedh", { x: 0, z: 12.0, yaw: 3.14, pitch: 0.02 }, 0.5, 0],
    ["vishwanath", { x: 251, z: 16.0, yaw: 0, pitch: 0.12 }, 0, 0],
    ["sarnath", { x: -251, z: 18.0, yaw: 0, pitch: 0.08 }, 0, 0],
    ["planet", { x: 0, z: 20, yaw: 0, pitch: 0 }, 0.5, 1]
  ]
};

export default varanasiCity;
