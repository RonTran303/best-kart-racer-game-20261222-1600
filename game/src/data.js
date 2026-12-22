// BLOOMKART GP - data.js
// Every countable thing in the game lives here as plain data: 24 circuits
// (each drivable both ways = 48 layouts), 16 racers, 12 items, 9 surfaces,
// 8 weathers, 128 named corners, a 20-round cup and 144 medals
// (gold/silver/bronze on each of the 48 layouts). The COUNTS object at the
// bottom is computed from these tables, never typed by hand, and the title
// screen, HUD and atlas all read from it.

export const SURFACES = [
  { id: 'asphalt',   name: 'Asphalt',    grip: 1.00, speed: 1.00, road: '#4a4f5e', edge: '#e8e8f0' },
  { id: 'dirt',      name: 'Dirt',       grip: 0.82, speed: 0.88, road: '#8a6844', edge: '#d9b98a' },
  { id: 'ice',       name: 'Ice',        grip: 0.45, speed: 1.04, road: '#bfe6f2', edge: '#ffffff' },
  { id: 'sand',      name: 'Sand',       grip: 0.70, speed: 0.80, road: '#e3c98f', edge: '#fff3d6' },
  { id: 'mud',       name: 'Mud',        grip: 0.62, speed: 0.74, road: '#5e4630', edge: '#a9825e' },
  { id: 'grass',     name: 'Grass',      grip: 0.78, speed: 0.82, road: '#5da653', edge: '#cdeec2' },
  { id: 'cobble',    name: 'Cobble',     grip: 0.92, speed: 0.95, road: '#7d7a8c', edge: '#e6e2f2' },
  { id: 'boardwalk', name: 'Boardwalk',  grip: 0.90, speed: 0.97, road: '#b08153', edge: '#ffe2b8' },
  { id: 'lavarock',  name: 'Lava Rock',  grip: 0.96, speed: 1.02, road: '#3c3438', edge: '#ff9a5c' },
];

export const WEATHERS = [
  { id: 'sun',     name: 'Sunshine', grip: 1.00 },
  { id: 'rain',    name: 'Rain',     grip: 0.86 },
  { id: 'snow',    name: 'Snowfall', grip: 0.90 },
  { id: 'fog',     name: 'Fog',      grip: 0.97 },
  { id: 'dusk',    name: 'Dusk',     grip: 1.00 },
  { id: 'storm',   name: 'Storm',    grip: 0.80 },
  { id: 'blossom', name: 'Blossom',  grip: 0.99 },
  { id: 'aurora',  name: 'Aurora',   grip: 0.98 },
];

// biome drives scenery + ground palette; surface/weather index the tables
// above; seed shapes the spline; corners = named corners on this circuit;
// shortcut = a dirt chord cutting one bend (slower ground, shorter line).
const T = (name, biome, surface, weather, seed, corners, shortcut) =>
  ({ name, biome, surface, weather, seed, corners, shortcut: !!shortcut });

export const TRACKS = [
  T('Petal Bay Circuit',    'meadow', 0, 6, 1101, 6, true),
  T('Lantern Harbor Loop',  'harbor', 7, 4, 2202, 5, false),
  T('Frostbite Falls',      'snow',   2, 2, 3303, 6, false),
  T('Ember Caldera Ring',   'lava',   8, 0, 4404, 5, true),
  T('Saffron Dunes GP',     'desert', 3, 0, 5505, 5, true),
  T('Mosswood Hollow',      'forest', 1, 1, 6606, 6, false),
  T('Neon Canal Circuit',   'city',   0, 4, 7707, 5, false),
  T('Aurora Shelf',         'snow',   2, 7, 8808, 5, false),
  T('Tidepool Boardwalk',   'harbor', 7, 0, 9909, 6, true),
  T('Cinder Ash Sprint',    'lava',   8, 5, 1010, 5, false),
  T('Willowmere Circuit',   'meadow', 5, 6, 1111, 5, true),
  T('Old Town Cobbles',     'city',   6, 3, 1212, 6, false),
  T('Mudflat Monsoon',      'swamp',  4, 5, 1313, 5, true),
  T('Sakura Switchbacks',   'forest', 0, 6, 1414, 6, false),
  T('Glacier Tongue GP',    'snow',   2, 2, 1515, 5, false),
  T('Oasis Mirage Loop',    'desert', 3, 4, 1616, 5, true),
  T('Firefly Fen Circuit',  'swamp',  1, 3, 1717, 5, false),
  T('Summit Cloud Ring',    'alpine', 0, 0, 1818, 6, false),
  T('Coral Strand Sprint',  'harbor', 3, 0, 1919, 5, true),
  T('Basalt Column GP',     'lava',   8, 4, 2020, 5, false),
  T('Honeydew Meadow GP',   'meadow', 5, 0, 2121, 5, true),
  T('Rainmarket Circuit',   'city',   6, 1, 2222, 5, false),
  T('Pinecrest Downhill',   'alpine', 1, 2, 2323, 5, true),
  T('Bloomheart Grand Prix','meadow', 0, 6, 2424, 6, true),
];

// Corner names are generated from these word banks by a fixed formula so
// every one of the 128 corners has a stable, unique-feeling name.
const CORNER_A = ['Petal', 'Horseshoe', 'Lantern', 'Saffron', 'Mossy', 'Cinder',
  'Willow', 'Aurora', 'Tidepool', 'Ember', 'Sakura', 'Glacier', 'Firefly',
  'Summit', 'Coral', 'Basalt', 'Honeydew', 'Pinecrest', 'Bloomheart', 'Velvet',
  'Copper', 'Juniper', 'Marigold', 'Tempest'];
const CORNER_B = ['Bend', 'Hairpin', 'Sweep', 'Kink', 'Carousel', 'Chicane',
  'Hook', 'Elbow', 'Crescent', 'Spiral'];
export function cornerName(trackIdx, cornerIdx) {
  const a = CORNER_A[(trackIdx * 7 + cornerIdx * 3) % CORNER_A.length];
  const b = CORNER_B[(trackIdx * 3 + cornerIdx * 7) % CORNER_B.length];
  return a + ' ' + b;
}

// 16 racers: distinct kart colour, helmet colour, and a speed/handling
// trade-off. The player picks one on the title screen; the other 15 are AI.
const R = (name, color, helmet, speed, handling) => ({ name, color, helmet, speed, handling });
export const RACERS = [
  R('YOU',    '#ff4757', '#ffffff', 1.00, 1.00),
  R('Mira',   '#ffa502', '#2f3542', 1.03, 0.94),
  R('Kaito',  '#2ed573', '#ffffff', 0.98, 1.05),
  R('Zoe',    '#1e90ff', '#ffd32a', 1.01, 1.00),
  R('Bruno',  '#eccc68', '#57606f', 1.05, 0.90),
  R('Pip',    '#ff6b81', '#ffffff', 0.96, 1.08),
  R('Sana',   '#7bed9f', '#2f3542', 1.00, 1.02),
  R('Otto',   '#70a1ff', '#ffffff', 1.02, 0.97),
  R('Lulu',   '#e056fd', '#ffd32a', 0.97, 1.06),
  R('Rex',    '#ff7f50', '#2f3542', 1.04, 0.92),
  R('Ivy',    '#2bcbba', '#ffffff', 0.99, 1.03),
  R('Noah',   '#a55eea', '#ffffff', 1.01, 0.99),
  R('Tara',   '#fd9644', '#57606f', 0.98, 1.04),
  R('Finn',   '#4b7bec', '#ffd32a', 1.02, 0.98),
  R('Momo',   '#fc5c65', '#ffffff', 0.95, 1.09),
  R('Vera',   '#26de81', '#2f3542', 1.03, 0.96),
];

// 12 items. `tier` drives the position-weighted comeback roll in items.js:
// front-runners mostly draw tier 0, the back of the field draws tier 2.
const I = (id, name, icon, color, tier, blurb) => ({ id, name, icon, color, tier, blurb });
export const ITEMS = [
  I('chili',   'Chili Boost',   '🌶', '#ff3838', 0, 'A short, spicy burst of speed.'),
  I('triple',  'Triple Chili',  '🌶🌶', '#ff6b35', 1, 'Three chili boosts in your pocket.'),
  I('shield',  'Bubble Shield', '🫧', '#54c8ff', 0, 'A bubble that eats one hit.'),
  I('ink',    'Ink Squid',     '🦑', '#5b4b8a', 1, 'Inks the karts ahead: slow and splattered.'),
  I('peel',   'Peel Trap',     '🍌', '#ffd32a', 0, 'Drop a peel. Someone will find it.'),
  I('melon',  'Rolling Melon', '🍉', '#2ed573', 1, 'A melon that rolls straight and spins karts.'),
  I('lantern', 'Homing Lantern','🏮', '#ff9f43', 1, 'A lantern that hunts the kart ahead.'),
  I('star',   'Starfruit Surge','⭐', '#f9ca24', 2, 'Invincible, fast, and sparkling.'),
  I('bell',   'Lightning Bell','🔔', '#f6e58d', 2, 'Shrinks every kart ahead of you.'),
  I('magnet', 'Magnet Coin',   '🧲', '#eb4d4b', 0, 'Pulls in coins and loose blooms nearby.'),
  I('feather', 'Feather Hop',   '🪶', '#dff9fb', 1, 'Hop clean over trouble, landing with boost.'),
  I('mist',   'Mirror Mist',   '🌫', '#95afc0', 2, 'Rivals ahead steer in mirror for a while.'),
];

// The Grand Cup: 20 rounds across the atlas, some circuits reversed.
export const CUP_ROUNDS = [
  [0, 0], [1, 0], [4, 1], [5, 0], [2, 0], [6, 1], [8, 0], [3, 0],
  [10, 1], [12, 0], [7, 0], [13, 1], [15, 0], [11, 0], [17, 1], [18, 0],
  [20, 0], [9, 1], [21, 0], [23, 0],
].map(([track, rev]) => ({ track, reverse: !!rev }));

export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 3, 2, 1, 1, 0, 0, 0, 0];
export const LAPS = 3;

// 144 medals: gold, silver and bronze target times on all 48 layouts.
export const MEDALS = [];
for (let t = 0; t < TRACKS.length; t++) {
  for (const rev of [false, true]) {
    for (const [medal, factor] of [['Gold', 1.0], ['Silver', 1.12], ['Bronze', 1.28]]) {
      MEDALS.push({ track: t, reverse: rev, medal, factor });
    }
  }
}

export const COUNTS = {
  circuits: TRACKS.length,
  layouts: TRACKS.length * 2,
  racers: RACERS.length,
  items: ITEMS.length,
  surfaces: SURFACES.length,
  weathers: WEATHERS.length,
  corners: TRACKS.reduce((n, t) => n + t.corners, 0),
  cupRounds: CUP_ROUNDS.length,
  medals: MEDALS.length,
};

export const COUNTS_LINE =
  `${COUNTS.circuits} circuits × 2 = ${COUNTS.layouts} layouts · ${COUNTS.racers} racers · ` +
  `${COUNTS.items} items · ${COUNTS.surfaces} surfaces · ${COUNTS.weathers} weathers · ` +
  `${COUNTS.corners} named corners · ${COUNTS.cupRounds}-round cup · ${COUNTS.medals} medals`;

export const BIOMES = {
  meadow: { ground: '#79c25f', ground2: '#6ab254', accent: '#ffb7d5', tree: '#3e8e4f' },
  forest: { ground: '#4e7d4a', ground2: '#44703f', accent: '#ffd9ec', tree: '#2d5a33' },
  harbor: { ground: '#e8d8a8', ground2: '#dec993', accent: '#4fb3d9', tree: '#3e8e6e' },
  snow:   { ground: '#eef6fb', ground2: '#dcecf6', accent: '#9fd4ef', tree: '#5b8a72' },
  lava:   { ground: '#4a3a3a', ground2: '#413232', accent: '#ff7b33', tree: '#2e2424' },
  desert: { ground: '#ecd29a', ground2: '#e2c384', accent: '#d98e4a', tree: '#7a9a4e' },
  city:   { ground: '#8d93a5', ground2: '#7f8598', accent: '#ffd32a', tree: '#4e7d5a' },
  swamp:  { ground: '#5f7d52', ground2: '#54704a', accent: '#a8d8b9', tree: '#38543a' },
  alpine: { ground: '#a8c6a2', ground2: '#97b893', accent: '#ffffff', tree: '#3c6e52' },
};
