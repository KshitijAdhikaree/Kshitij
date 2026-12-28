import { AU_KM, LY_KM } from "./spaceDistance";

export const kmPerUnit = 20000;
export const AU = AU_KM / kmPerUnit,
  LY = LY_KM / kmPerUnit;
export const horizon = 46.5e9 * LY;
export const names = [
  "Saturn",
  "Jupiter",
  "Mars",
  "The Moon",
  "Gaia BH1",
  "Mercury",
  "Venus",
  "Earth",
  "Uranus",
  "Neptune",
  "Sun",
];
export const catalog = {};
function add(name, type, fact, color, extra = {}) {
  if (!names.includes(name)) names.push(name);
  catalog[name] = { name, type, fact, color, ...extra };
}
for (const [i, name] of names.entries())
  add(
    name,
    i === 10 ? "Star" : i === 3 ? "Moon" : "Planet",
    "",
    [
      "#f3c990",
      "#efb689",
      "#fc8962",
      "#dbdce3",
      "",
      "#c0aea1",
      "#f2b96b",
      "#66c1ff",
      "#8be3eb",
      "#708eff",
      "#ffb163",
    ][i],
    {
      // Equatorial radii in km, shared with the real-size flight models.
      radius: {
        Mercury: 2439.5,
        Venus: 6052,
        Earth: 6378,
        "The Moon": 1737.5,
        Mars: 3396,
        Jupiter: 71492,
        Saturn: 60268,
        Uranus: 25559,
        Neptune: 24764,
        Sun: 695700,
      }[name],
      file:
        { Earth: "earth_daymap", Venus: "venus_atmosphere", "The Moon": "moon" }[name] ||
        name.toLowerCase(),
    },
  );
catalog["The Moon"].parent = "Earth";
// Approximate equatorial J2000 directions in degrees, radial distances in light years.
// Rotate into ecliptic coordinates with the orbital plane along XZ.
function deep(name, type, ra, dec, ly, color, fact) {
  const a = (ra * Math.PI) / 180,
    d = (dec * Math.PI) / 180,
    e = (23.439 * Math.PI) / 180;
  const x = Math.cos(a) * Math.cos(d),
    y = Math.sin(a) * Math.cos(d),
    z = Math.sin(d);
  add(name, type, fact, color, {
    center: [y * Math.cos(e) + z * Math.sin(e), z * Math.cos(e) - y * Math.sin(e), x].map(
      (n) => n * ly * LY,
    ),
  });
}
deep(
  "Gaia BH1",
  "Black hole",
  262.17,
  -0.58,
  1560,
  "#ff905b",
  "A companion star’s orbit revealed this dormant black hole. The glowing disk here is an illustration.",
);
function satellite(name, parent, km, days, radius, color, fact, type = "Moon") {
  add(name, type, fact, color, { parent, km, days, radius });
}
for (const row of [
  [
    "Phobos",
    "Mars",
    9376,
    0.319,
    11,
    "#b4a094",
    "This small moon circles Mars faster than the planet rotates.",
  ],
  ["Deimos", "Mars", 23463, 1.26, 6, "#cebbaa", "The outer moon of Mars has a dusty surface."],
  [
    "Io",
    "Jupiter",
    421700,
    1.769,
    1822,
    "#ffcd65",
    "Jupiter’s tides heat Io and power its volcanoes.",
  ],
  [
    "Europa",
    "Jupiter",
    671100,
    3.55,
    1561,
    "#ead3b2",
    "A salty ocean may lie beneath the cracked ice.",
  ],
  [
    "Ganymede",
    "Jupiter",
    1070400,
    7.15,
    2634,
    "#a29186",
    "The largest moon in the Solar System has its own magnetic field.",
  ],
  [
    "Callisto",
    "Jupiter",
    1882700,
    16.69,
    2410,
    "#b9aaa3",
    "Impact craters record billions of years of surface history.",
  ],
  [
    "Titan",
    "Saturn",
    1221870,
    15.95,
    2575,
    "#f1af57",
    "Liquid methane and ethane fill lakes beneath a hazy sky.",
  ],
  [
    "Enceladus",
    "Saturn",
    238000,
    1.37,
    252,
    "#e0f8ff",
    "Icy jets escape through fractures near the south pole.",
  ],
  ["Titania", "Uranus", 436000, 8.71, 789, "#a6c5d7", "Long valleys cut across this icy moon."],
  ["Triton", "Neptune", 354800, 5.88, 1353, "#b9dce3", "Triton orbits against Neptune’s rotation."],
  ["Charon", "Pluto", 19596, 6.39, 606, "#b6afac", "Pluto and Charon always face each other."],
])
  satellite(...row);
for (const [name, au, r, color, fact, type] of [
  ["Ceres", 2.77, 470, "#b8b2ab", "Bright salt deposits lie inside Occator crater."],
  ["Pluto", 39.48, 1188, "#ecc3a2", "Nitrogen ice flows across a heart-shaped plain."],
  ["Haumea", 43.1, 780, "#c9e4f2", "Fast rotation gives this world an elongated shape."],
  ["Makemake", 45.8, 715, "#d48b65", "Frozen methane covers parts of this distant world."],
  ["Eris", 67.8, 1163, "#d8e5ff", "This icy world has a moon called Dysnomia."],
  [
    "Vesta",
    2.36,
    263,
    "#a7a4ab",
    "A giant impact basin dominates the southern hemisphere.",
    "Asteroid",
  ],
  [
    "Halley’s Comet",
    17.8,
    5.5,
    "#90ecff",
    "This comet returns roughly every 76 years. The map simplifies its eccentric orbit.",
    "Comet",
  ],
  ["67P", 3.46, 2, "#b7cecd", "Rosetta explored this comet with two connected lobes.", "Comet"],
])
  satellite(name, "Sun", au * AU_KM, 365.25 * au ** 1.5, r, color, fact, type || "Dwarf planet");
for (const [name, au, fact] of [
  ["Asteroid belt", 2.6, "Most main-belt asteroids orbit between Mars and Jupiter."],
  ["Kuiper belt", 44, "A broad disk of icy bodies beyond Neptune."],
  ["Oort Cloud", 50000, "A proposed spherical reservoir of distant comets."],
])
  satellite(
    name,
    "Sun",
    au * AU_KM,
    365.25 * au ** 1.5,
    0,
    "#86cee1",
    fact + " This stop is a representative waypoint.",
    "Region",
  );
for (const [n, a, d, l, c, f] of [
  [
    "Proxima Centauri",
    217.44,
    -62.68,
    4.246,
    "#ff754e",
    "The closest star to the Sun is a red dwarf.",
  ],
  [
    "Alpha Centauri A",
    219.9,
    -60.83,
    4.37,
    "#ffe2ac",
    "A Sun-like star in a nearby triple system.",
  ],
  [
    "Barnard’s Star",
    269.45,
    4.69,
    5.95,
    "#ff7856",
    "This red dwarf moves unusually quickly across our sky.",
  ],
  [
    "Sirius",
    101.29,
    -16.72,
    8.6,
    "#b6e2ff",
    "The brightest star in Earth’s night sky has a white dwarf companion.",
  ],
  ["Vega", 279.23, 38.78, 25, "#b2ccff", "This bright star in Lyra spins rapidly."],
  ["TRAPPIST-1", 346.62, -5.04, 40.7, "#ff7450", "Seven known rocky planets orbit this cool star."],
  [
    "Polaris",
    37.95,
    89.26,
    433,
    "#ffe8cd",
    "Earth’s north pole points close to this variable star.",
  ],
  [
    "Betelgeuse",
    88.79,
    7.41,
    550,
    "#ff8954",
    "The distance to this red supergiant in Orion is uncertain.",
  ],
])
  deep(n, "Star", a, d, l, c, f);
for (const [surface, stars] of Object.entries({
  "red-dwarf": ["Proxima Centauri", "Barnard’s Star", "TRAPPIST-1"],
  "blue-star": ["Sirius", "Vega"],
  "solar-star": ["Alpha Centauri A", "Polaris"],
  "red-giant": ["Betelgeuse"],
})) {
  for (const name of stars) catalog[name].surface = surface;
}
satellite(
  "Proxima Centauri b",
  "Proxima Centauri",
  0.04856 * AU_KM,
  11.19,
  7000,
  "#9dc8ba",
  "This planet completes a year in just over eleven Earth days.",
  "Exoplanet",
);
catalog["Proxima Centauri b"].surface = "proxima-b";
[0.01154, 0.0158, 0.02227, 0.02925, 0.03849, 0.04683, 0.06189].forEach((a, i) => {
  const letter = "bcdefgh"[i];
  satellite(
    "TRAPPIST-1 " + letter,
    "TRAPPIST-1",
    a * AU_KM,
    [1.51, 2.42, 4.05, 6.1, 9.21, 12.35, 18.77][i],
    6371 * [1.12, 1.1, 0.79, 0.92, 1.05, 1.13, 0.76][i],
    ["#fc926a", "#c37a5e", "#efa869", "#95cbb9", "#96b5e1", "#8bc6da", "#abcafa"][i],
    "Planet " + (i + 1) + " of seven in this tightly packed system. Surface colors are imagined.",
    "Exoplanet",
  );
  catalog["TRAPPIST-1 " + letter].surface = "trappist-" + letter;
});
for (const row of [
  [
    "Orion Nebula",
    "Nebula",
    83.82,
    -5.39,
    1344,
    "#f98cba",
    "A stellar nursery lit by young massive stars.",
  ],
  [
    "Eagle Nebula",
    "Nebula",
    274.7,
    -13.8,
    7000,
    "#ed985f",
    "Dense gas and dust form the Pillars of Creation.",
  ],
  [
    "Crab Nebula",
    "Nebula",
    83.63,
    22.01,
    6500,
    "#71d7f4",
    "Debris from a supernova observed in 1054.",
  ],
  [
    "Vela Pulsar",
    "Pulsar",
    128.84,
    -45.18,
    960,
    "#a7edff",
    "A spinning neutron star sweeps radiation across space.",
  ],
  [
    "Sagittarius A*",
    "Black hole",
    266.42,
    -29,
    26000,
    "#ffad60",
    "A supermassive black hole at the heart of the Milky Way.",
  ],
  [
    "Large Magellanic Cloud",
    "Galaxy",
    80.9,
    -69.76,
    163000,
    "#b5b2ff",
    "A satellite galaxy of the Milky Way.",
  ],
  [
    "Andromeda",
    "Galaxy",
    10.68,
    41.27,
    2.54e6,
    "#f9d3a8",
    "M31 is the nearest large spiral galaxy to our own.",
  ],
  [
    "Triangulum",
    "Galaxy",
    23.46,
    30.66,
    2.73e6,
    "#82cbff",
    "M33 is a smaller spiral in the Local Group.",
  ],
  [
    "Whirlpool",
    "Galaxy",
    202.47,
    47.2,
    31e6,
    "#a2caff",
    "M51 has a companion interacting with its spiral arms.",
  ],
  [
    "Virgo Cluster",
    "Galaxy cluster",
    187.7,
    12.4,
    54e6,
    "#abdeff",
    "A nearby concentration of galaxies that includes M87.",
  ],
  [
    "Coma Cluster",
    "Galaxy cluster",
    194.95,
    27.98,
    320e6,
    "#e9c69c",
    "Galaxy motions here offered early evidence for dark matter.",
  ],
  [
    "Laniakea",
    "Supercluster",
    243,
    -60,
    220e6,
    "#f9c393",
    "Our home supercluster. This waypoint represents the Great Attractor region.",
  ],
  [
    "Shapley Supercluster",
    "Supercluster",
    202,
    -31,
    650e6,
    "#b0bfff",
    "An immense concentration of galaxy clusters.",
  ],
  [
    "Cosmic web",
    "Illustration",
    54,
    20,
    9e9,
    "#a6cdff",
    "An illustrative section of the filaments and voids between galaxy clusters.",
  ],
  [
    "Observable horizon",
    "Illustration",
    273,
    44,
    46.5e9,
    "#ffbf87",
    "An illustrative direction at the approximate comoving radius of the observable universe. This is an observational limit, not a physical wall.",
  ],
])
  deep(...row);
export const entries = names.map((n) => catalog[n]);
export const drives = ["Auto", "Hyperdrive", "Warp", "Jump"];
