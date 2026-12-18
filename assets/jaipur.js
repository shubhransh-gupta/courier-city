/**
 * Courier City — Jaipur (जयपुर · The Pink City)
 * Hawa Mahal, Amber Fort, Jal Mahal, Jantar Mantar, Johari Bazaar & Pink City Towers.
 */
import lucknowCity from "./lucknow.js";
import { w as wrapX, af as Ts } from "./preload-helper-CCnR14CO.js";
import { b as buildTerrain } from "./ground-VheAI4Mv.js";

const LT = 2 * Math.PI * 240;

const P = {
  pink: 0xd97d6b,
  pinkDark: 0xb85a49,
  terracotta: 0xc2543a,
  sandstone: 0xe6c3a1,
  whiteTrim: 0xfbf4e9,
  gold: 0xd4af37,
  asphalt: 0x555250,
  laneYellow: 0xf5b82e,
  lawn: 0x4e7c44,
  lake: 0x2f6a72,
  glow: 0xffd578,
  bark: 0x5a4231,
  leaf: 0x568246
};

const stations = [
  { id: "hawamahal", x: 0, en: "HAWA MAHAL", label: "Hawa Mahal", hi: "हवा महल", code: "HWMH" },
  { id: "jantarmantar", x: 251, en: "JANTAR MANTAR", label: "Jantar Mantar", hi: "जंतर मंतर", code: "JNTM" },
  { id: "jalmahal", x: 502, en: "JAL MAHAL", label: "Jal Mahal", hi: "जल महल", code: "JLMH" },
  { id: "johari", x: -251, en: "JOHARI BAZAAR", label: "Johari Bazaar", hi: "जौहरी बाज़ार", code: "JHRB" },
  { id: "amber", x: -502, en: "AMBER FORT", label: "Amber Fort", hi: "आमेर क़िला", code: "AMBF" }
];

function terrainH(x, z) {
  if (Math.abs(z - 17) < 7.2) return 0.0; // Flat road corridor for Pa traffic (y = 0.05)
  if (z < -12) return -2.2; // Deep Man Sagar Lake bed below water.level = -1.0
  if (z > 65) return 0.6 + Math.sin(x * 0.03) * 4.5; // Aravalli ridge
  return 0.25;
}

function groundColor(x, z) {
  if (z < -12) return P.lake;
  if (z >= 10 && z <= 24) return P.asphalt;
  if (z > 65) return P.sandstone;
  return 0xc9a07b;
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
    b.box(x, 0.01, 17, 24.4, 0.02, 14, P.asphalt, { solid: false, floor: true });
    b.box(x, 0.035, 17, 10, 0.01, 0.35, P.laneYellow, { bucket: "noshadow" });
  }
}

function buildHawaMahal(b) {
  // Iconic 5-story pyramidal pink honeycomb facade
  const hx = 0, hz = 40;
  b.box(hx, 0.4, hz, 42, 2.0, 14, P.pinkDark);
  const tiers = [
    [36, 6.5, 11],
    [30, 6.0, 9.5],
    [24, 5.5, 8],
    [16, 5.0, 6.5],
    [9, 4.5, 5]
  ];
  let y = 2.4;
  for (const [w, h, d] of tiers) {
    b.box(hx, y, hz, w, h, d, P.pink);
    b.box(hx, y + h, hz, w + 0.8, 0.6, d + 0.6, P.whiteTrim);
    // Jharokha honeycomb windows
    const count = Math.floor(w / 4);
    for (let i = -Math.floor(count / 2); i <= Math.floor(count / 2); i++) {
      b.box(hx + i * 3.6, y + 1.4, hz - d / 2 - 0.15, 1.8, 2.6, 0.4, P.glow);
      b.put(Ts.dome(12), hx + i * 3.6, y + 4.1, hz - d / 2, 1.1, 1.4, 1.0, P.pinkDark);
    }
    y += h + 0.6;
  }
  b.put(Ts.dome(12), hx, y, hz, 6.4, 8.0, 6.4, P.pinkDark);
  b.cyl(hx, y + 4.0, hz, 0.25, 2.5, P.gold);
}

function buildAmberFort(b) {
  const ax = -502, az = 48;
  b.box(ax, 0.4, az, 62, 4.0, 28, P.sandstone);
  b.box(ax, 4.4, az, 52, 14, 20, P.pinkDark);
  b.box(ax, 18.4, az, 54, 1.5, 22, P.whiteTrim);
  for (const dx of [-24, 0, 24]) {
    b.cyl(ax + dx, 4.4, az - 10, 4.2, 22, P.sandstone);
    b.put(Ts.dome(12), ax + dx, 26.4, az - 10, 8.4, 10.4, 8.4, P.gold);
  }
}

function buildJalMahal(b) {
  const jx = 502, jz = -24;
  b.box(jx, -1.0, jz, 30, 3.2, 22, P.sandstone);
  b.box(jx, 2.2, jz, 26, 8.5, 18, P.pink);
  b.box(jx, 10.7, jz, 28, 1.0, 19.5, P.whiteTrim);
  for (const dx of [-10, 10]) {
    for (const dz of [-6, 6]) {
      b.put(Ts.dome(12), jx + dx, 11.7, jz + dz, 2.8, 3.6, 2.8, P.pinkDark);
    }
  }
  b.put(Ts.dome(12), jx, 11.7, jz, 4.5, 5.5, 4.5, P.whiteTrim);
}

function buildJantarMantar(b) {
  const mx = 251, mz = 42;
  b.box(mx, 0.4, mz, 40, 1.0, 26, P.sandstone);
  // Samrat Yantra giant triangular sundial
  b.box(mx - 6, 1.4, mz, 4.5, 22, 12, P.whiteTrim);
  b.box(mx + 10, 1.4, mz, 14, 10, 14, P.pink);
  b.put(Ts.dome(12), mx + 10, 11.4, mz, 11.0, 11.0, 11.0, P.gold);
}

function buildNahargarhFort(b) {
  const x = -630, z = 54;
  b.box(x, 0.2, z, 58, 5.0, 22, P.sandstone);
  b.box(x, 5.2, z, 50, 12, 16, P.pinkDark);
  b.box(x, 17.2, z, 52, 1.4, 17.5, P.whiteTrim);
  for (const dx of [-22, 0, 22]) {
    b.cyl(x + dx, 5.2, z - 8, 3.6, 18, P.sandstone);
    b.put(Ts.dome(12), x + dx, 23.2, z - 8, 7.2, 7.6, 7.2, P.gold);
  }
}

function buildPatrikaGate(b) {
  const x = -376, z = 34;
  b.box(x, 0.2, z, 36, 1.2, 12, P.whiteTrim);
  const cols = [P.pink, 0x0ea5e9, 0xd97706, 0x16a34a, P.terracotta];
  for (let i = -2; i <= 2; i++) {
    b.box(x + i * 6.8, 1.4, z, 5.8, 14, 9.5, cols[i + 2]);
    b.put(Ts.dome(12), x + i * 6.8, 15.4, z, 5.4, 6.0, 5.4, P.gold);
  }
  b.box(x, 12.2, z, 35, 1.2, 10.5, P.whiteTrim);
}

function buildBapuBazaar(b) {
  const x = -125, z = 36;
  b.box(x, 0.2, z, 54, 10, 16, P.pink);
  b.box(x, 10.2, z, 55, 1.0, 17, P.whiteTrim);
  const awningCols = [0xf97316, 0x0ea5e9, 0xe11d48, 0xeab308];
  for (let i = -3; i <= 3; i++) {
    b.box(x + i * 7.2, 4.0, z - 8.6, 6.2, 0.45, 2.2, awningCols[(i + 3) % awningCols.length]);
    b.box(x + i * 7.2, 1.0, z - 8.1, 5.2, 2.8, 0.3, P.glow);
  }
}

function buildCityPalace(b) {
  const x = 125, z = 44;
  b.box(x, 0.2, z, 52, 1.4, 26, P.sandstone);
  b.box(x, 1.6, z, 44, 13, 18, P.pink);
  b.box(x, 14.6, z, 46, 1.2, 19.5, P.whiteTrim);
  for (const dx of [-16, 0, 16]) {
    b.put(Ts.dome(12), x + dx, 15.8, z, dx === 0 ? 11.0 : 6.4, dx === 0 ? 12.0 : 7.0, dx === 0 ? 11.0 : 6.4, dx === 0 ? P.gold : P.whiteTrim);
  }
}

function buildAlbertHall(b) {
  const x = 376, z = 44;
  b.box(x, 0.2, z, 54, 1.4, 24, P.lawn);
  b.box(x, 1.6, z, 46, 12, 16, P.sandstone);
  b.box(x, 13.6, z, 48, 1.2, 17.5, P.whiteTrim);
  // Central clock dome + twin flanking domes
  b.cyl(x, 14.8, z, 5.8, 8.5, P.sandstone);
  b.put(Ts.dome(12), x, 23.3, z, 11.6, 11.2, 11.6, P.gold);
  for (const dx of [-18, 18]) {
    b.cyl(x + dx, 14.8, z, 3.6, 6.0, P.pink);
    b.put(Ts.dome(12), x + dx, 20.8, z, 7.2, 7.6, 7.2, P.pinkDark);
  }
}

function buildBirlaMandir(b) {
  const x = 630, z = 44;
  b.box(x, 0.2, z, 44, 1.6, 24, P.lawn);
  b.box(x, 1.8, z, 32, 11, 16, P.whiteTrim);
  // Soaring white marble shikharas
  b.cyl(x, 12.8, z, 5.2, 11, P.whiteTrim);
  b.put(Ts.dome(12), x, 23.8, z, 10.4, 14.0, 10.4, P.whiteTrim);
  b.cyl(x, 30.8, z, 0.3, 4.0, P.gold);
  for (const dx of [-11, 11]) {
    b.cyl(x + dx, 12.8, z, 3.2, 7.0, P.whiteTrim);
    b.put(Ts.dome(12), x + dx, 19.8, z, 6.4, 8.4, 6.4, P.whiteTrim);
  }
}

function buildJaipurFill(b) {
  buildNahargarhFort(b);
  buildPatrikaGate(b);
  buildBapuBazaar(b);
  buildCityPalace(b);
  buildAlbertHall(b);
  buildBirlaMandir(b);

  const monumentXs = [-630, -376, -125, 125, 376, 630];
  const forestColors = [P.leaf, 0x3b6330, 0x4f7f3f, 0xd8a832, 0xd96838];
  const towerColors = [P.pink, P.terracotta, P.pinkDark, P.sandstone];

  // Continuous Pink City havelis & skyline towers along south side
  for (let x = -LT / 2 + 8; x <= LT / 2 - 8; x += 18) {
    const wx = wrapX(x);
    if (stations.some(s => Math.abs(wrapX(wx - s.x)) < 32)) continue;
    if (monumentXs.some(mx => Math.abs(wrapX(wx - mx)) < 34)) continue;
    const seed = Math.abs(Math.sin(wx * 0.19));
    const h = 14 + Math.floor(seed * 32);
    const col = towerColors[Math.abs(Math.floor(wx)) % towerColors.length];
    b.box(wx, 0.4, 38 + seed * 10, 13, h, 11, col);
    b.box(wx, 0.4 + h, 38 + seed * 10, 13.8, 0.8, 11.8, P.whiteTrim);
    for (let wy = 4; wy < h - 2; wy += 4.5) {
      b.box(wx, wy, 32.3 + seed * 10, 9.6, 1.3, 0.3, wy % 9 < 4.5 ? P.glow : P.pinkDark);
    }
    b.put(Ts.dome(12), wx, 1.2 + h, 38 + seed * 10, 5.2, 5.8, 5.2, P.pinkDark);
    b.cyl(wx, 0.4, 25.5, 0.24, 5.0, P.bark);
    b.put(Ts.blob(1), wx, 5.4, 25.5, 6.0, 4.8, 6.0, P.leaf);
  }

  // Aravalli Dense Forest Belt (south ridge, z = 62..118)
  for (let x = -LT / 2; x < LT / 2; x += 14) {
    const wx = wrapX(x);
    for (let z = 62; z <= 118; z += 13) {
      const tx = wrapX(wx + Math.sin(wx * 0.29 + z * 0.17) * 4.0);
      const tz = z + Math.cos(wx * 0.21 + z * 0.23) * 3.5;
      const scale = 0.9 + Math.abs(Math.sin(tx * 0.13 + tz * 0.17)) * 0.95;
      const col = forestColors[Math.abs(Math.floor(tx + tz)) % forestColors.length];
      b.cyl(tx, 0.2, tz, 0.32 * scale, 5.2 * scale, P.bark);
      b.put(Ts.blob(1), tx, 5.0 * scale, tz, 7.8 * scale, 6.2 * scale, 7.8 * scale, col);
    }
  }

  // North lakeside forest & Rajput skyline (z = -46..-104)
  for (let x = -LT / 2; x < LT / 2; x += 16) {
    const wx = wrapX(x);
    for (const zBand of [-46, -62, -78, -94]) {
      const tx = wrapX(wx + Math.cos(wx * 0.23 + zBand * 0.19) * 3.8);
      const tz = zBand + Math.sin(wx * 0.17 + zBand * 0.21) * 3.2;
      const scale = 0.85 + Math.abs(Math.cos(tx * 0.11 + tz * 0.17)) * 0.9;
      const col = forestColors[Math.abs(Math.floor(tx * 2 + tz)) % forestColors.length];
      b.cyl(tx, 0.2, tz, 0.30 * scale, 4.8 * scale, P.bark);
      b.put(Ts.blob(1), tx, 4.8 * scale, tz, 7.4 * scale, 5.8 * scale, 7.4 * scale, col);
    }
  }

  // North lakeside heritage pavilions & lamps
  for (let x = -LT / 2 + 10; x < LT / 2 - 10; x += 36) {
    const wx = wrapX(x);
    b.box(wx, 0.4, -34, 10, 8, 8, P.pink);
    b.put(Ts.dome(12), wx, 8.4, -34, 8.0, 6.0, 8.0, P.gold);
  }
}

const jaipurCity = {
  ...lucknowCity,
  id: "jaipur",
  name: "Jaipur",
  script: "जयपुर",
  lang: "hi",
  accent: "#d95f4b",
  line: "Jaipur Metro Pink Line",
  season: "October. Royal Rajputana dusk over Hawa Mahal, Man Sagar Lake reflections around Jal Mahal, bustling Johari Bazaar.",
  terrainH,
  zoneAt,
  stations,
  districts: [
    ["terrain", "Sculpting the Aravalli hills & Man Sagar Lake", async () => ({
      build: (b) => { buildTerrain(b, terrainH, groundColor); buildRoads(b); }
    })],
    ["hawamahal", "Raising Hawa Mahal's pink honeycomb facade", async () => ({ build: (b) => buildHawaMahal(b) })],
    ["amber", "Fortifying Amber Fort ramparts & chhatris", async () => ({ build: (b) => buildAmberFort(b) })],
    ["jalmahal", "Floating Jal Mahal on Man Sagar Lake", async () => ({ build: (b) => buildJalMahal(b) })],
    ["jantarmantar", "Calibrating Jantar Mantar's Samrat Yantra", async () => ({ build: (b) => buildJantarMantar(b) })],
    ["fill", "Building Pink City havelis & bazaars", async () => ({ build: (b) => buildJaipurFill(b) })]
  ],
  start: { x: 0, z: 23.0, yaw: 0, pitch: 0.08 },
  water: { level: -1.0 },
  preview: {
    land: 0xc9a07b,
    city: [0xd97d6b, 0xb85a49, 0xe6c3a1, 0xfbf4e9, 0xd4af37],
    trees: [0x568246, 0x3b6330, 0xf5cc25],
    hill: 0xb58d6c,
    water: 0x2f6a72,
    line: 0xd95f4b
  },
  fpsPoses: [
    ["hawamahal", { x: 0, z: 16.0, yaw: 0, pitch: 0.1 }, 0, 0],
    ["jantarmantar", { x: 251, z: 16.0, yaw: 0, pitch: 0.08 }, 0, 0],
    ["jalmahal", { x: 502, z: 12.0, yaw: 3.14, pitch: 0.02 }, 0.5, 0],
    ["amber", { x: -502, z: 18.0, yaw: 0, pitch: 0.1 }, 0, 0],
    ["planet", { x: 0, z: 20, yaw: 0, pitch: 0 }, 0.5, 1]
  ]
};

export default jaipurCity;
