// config.js — tuning numbers and the layout of the Lantern Reach system.
// One job: every number the rest of the game balances against lives here.

export const CONFIG = {
  missionDays: 14,
  daySeconds: 40, // one mission day in real seconds while playing
  ship: {
    thrust: 165, // acceleration, world units / s^2
    brake: 260,
    maxSpeed: 440,
    radius: 14,
    hull: 100,
    fuel: 100,
    energy: 100,
  },
  fuelDrainPerSec: 2.4, // while thrusting
  brakeDrainPerSec: 1.0,
  scanEnergyCost: 5,
  energyRegenPerSec: 4,
  scanRadius: 560, // a scan reveals relic signals inside this range
  scanRevealRange: 520, // relic must be within this of the ship to be revealed
  surveyRange: 100, // distance past a body's edge where surveying works
  surveyMaxSpeed: 60, // must be slower than this to hold a survey
  surveySeconds: 3,
  dockSeconds: 2,
  starGM: 95000, // gravity strength of the Lantern Star
  planetGM: 2600,
  stationGM: 0,
  asteroidBelt: { inner: 1180, outer: 1330, count: 64 },
  relicCount: 3,
  planetsToWin: 4,
  cameraZoomMin: 0.45,
  cameraZoomMax: 1.6,
};

// Planets are placed by design, not by chance: the route itself is the puzzle.
// orbit: distance from the star. angle: starting position on the orbit.
export const PLANETS = [
  {
    id: 'furnace', name: '炉心', en: 'Furnace',
    orbit: 520, radius: 46, angle: 0.6, orbitSpeed: 0.011,
    palette: ['#ff5a1f', '#c22e00', '#ffb347'],
    kind: 'lava',
    blurb: '熔岩海翻滚，矿石裸露在冷却的黑壳上。',
    yield: { ore: 26, data: 8, fuel: 0 },
  },
  {
    id: 'moss', name: '苔原', en: 'Moss',
    orbit: 950, radius: 58, angle: 2.4, orbitSpeed: 0.0075,
    palette: ['#3fae5a', '#1d6b33', '#a8e063'],
    kind: 'jungle',
    blurb: '整颗行星是一片会呼吸的苔藓海，孢子云里藏着古老的信号。',
    yield: { ore: 10, data: 22, fuel: 0 },
  },
  {
    id: 'frostsea', name: '霜海', en: 'Frostsea',
    orbit: 1450, radius: 64, angle: 4.1, orbitSpeed: 0.0055,
    palette: ['#bfe8ff', '#5aa9d6', '#ffffff'],
    kind: 'ice',
    blurb: '冰盖之下是液态水——水就是燃料，凿开它就能回家。',
    yield: { ore: 6, data: 10, fuel: 55 },
  },
  {
    id: 'duststorm', name: '尘暴', en: 'Duststorm',
    orbit: 1950, radius: 52, angle: 5.3, orbitSpeed: 0.0042,
    palette: ['#d99a4e', '#8a5a1e', '#f2c879'],
    kind: 'desert',
    blurb: '沙暴把整片大陆磨成齑粉，风暴眼里埋着东西。',
    yield: { ore: 20, data: 14, fuel: 0 },
  },
  {
    id: 'hollow', name: '幽谷', en: 'Hollow',
    orbit: 2450, radius: 40, angle: 1.2, orbitSpeed: 0.0034,
    palette: ['#9aa0a8', '#565b63', '#d7dade'],
    kind: 'crater',
    blurb: '环形山像一只只空眼睛，盯着来访者。',
    yield: { ore: 14, data: 18, fuel: 0 },
  },
];

export const STATION = {
  id: 'lantern', name: '灯塔站', en: 'Lantern Station',
  orbit: 800, radius: 26, angle: 3.6, orbitSpeed: 0.008,
  blurb: '母港。加满油、修好船，然后再出发。',
};

export const DERELICT = {
  id: 'ghost', name: '幽灵驳船', en: 'Ghost Barge',
  orbit: 1700, radius: 30, angle: 0.2, orbitSpeed: 0.0048,
  blurb: '一艘无主的驳船漂在航道边，舱门虚掩着。',
  yield: { ore: 8, data: 26, fuel: 10 },
};

export const RELICS = [
  { id: 'relic-1', name: '星图碎片', hint: '信号来自苔原外侧的碎石区。' },
  { id: 'relic-2', name: '先民信标', hint: '信号藏在小行星带深处。' },
  { id: 'relic-3', name: '静默核心', hint: '信号在幽谷轨道之外徘徊。' },
];

export const STAR = {
  name: '灯塔星', en: 'Lantern Star',
  radius: 220,
};
