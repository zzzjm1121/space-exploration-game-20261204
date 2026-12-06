// Kestrel Survey — configuration: the world, the ship and the mission rules.
// One place for every number the rest of the game reads, so tuning never
// means hunting through the simulation or the renderer.

export const VIEW = { width: 1280, height: 800 };

export const WORLD = {
  width: 3600,
  height: 2600,
  seed: 7,
  missionSeconds: 360,
  starLayers: [90, 60, 36],
  nebulae: 3,
  asteroids: 46,
  artifacts: 3,
};

export const SHIP = {
  radius: 14,
  thrust: 260,
  maxSpeed: 300,
  drag: 0.55,
  brake: 200,
  hull: 100,
  fuel: 100,
  fuelDrainPerSecond: 1.6,
  scanRange: 150,
  collectRange: 46,
  dockRange: 90,
  scanSeconds: 1.5,
  asteroidDamage: 14,
};

export const BASE = { x: 420, y: 2050, radius: 34, name: 'Beacon Halcyon' };

// Planets worth reaching: name, kind, colour, size, survey payout and flavour.
// Positions are set by the world generator from the seed; these are the facts.
export const PLANETS = [
  { name: 'Theros', kind: 'Ferric plains', colour: '#c96b3a', radius: 52, payout: 120, note: 'Iron-rich dust seas, old riverbeds.' },
  { name: 'Veyla', kind: 'Ice world', colour: '#9fd8e8', radius: 44, payout: 140, note: 'Glacial shelves over a black ocean.' },
  { name: 'Kargath', kind: 'Volcanic', colour: '#d84a2b', radius: 48, payout: 160, note: 'Lava flows still warm under ash.' },
  { name: 'Mirelle', kind: 'Jungle world', colour: '#5da864', radius: 58, payout: 180, note: 'Canopy signals repeat every 11 seconds.' },
  { name: 'Ostara', kind: 'Desert world', colour: '#d8b25a', radius: 46, payout: 150, note: 'Dune fields hide buried structures.' },
  { name: 'Pell', kind: 'Gas giant', colour: '#b08fd8', radius: 86, payout: 200, note: 'Storm bands rich in helium-3.' },
  { name: 'Nadir', kind: 'Dead rock', colour: '#8a8f98', radius: 38, payout: 110, note: 'Silent. Too silent. Worth a look.' },
];

export const ARTIFACT_NAMES = [
  'Derelict probe “Longlight”',
  'Signal buoy, unknown make',
  'Crashed lander, crew gone',
];

export const STEP = 1 / 60;

export const SCORE = {
  planetBonus: 250,
  artifactBonus: 400,
  surveyCompleteBonus: 1000,
  timeBonusPerSecond: 5,
};
