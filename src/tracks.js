// The tracks, as data: the road is read by road.js. `things` lie on tiles (at), on the left (-1), in the middle (0) or on
// the right (1): see things.js. last: comes with the last lap; until: is gone by then.
export const LAPS = 4;
export const STOPS = [
  { id: 'drain', tracks: ['plughole', 'spillway', 'tidemark', 'low_water'] },
  { id: 'pans', tracks: ['crust', 'brine', 'rake', 'conveyor'] },
  { id: 'ridge', tracks: ['crosswind', 'blade', 'washboard', 'long_drop'] },
  { id: 'glass', tracks: ['pane', 'sprinkler', 'two_aisles', 'compost'] },
  { id: 'mast', tracks: ['spiral', 'woofer', 'lights_out', 'sign_off'] },
];
export const TRACKS = [
  // The Drain: an emptied reservoir.
  {
    id: 'plughole',
    song: 'exposure',
    road: 's5 R s u s r s3 b s3 R s d s r s2',
    things: [
      { at: 6, side: -1, what: 'soft' },
      { at: [9, 10], side: 1, what: 'soft', last: true },
    ],
  },
  {
    id: 'spillway',
    song: 'depot',
    road: 's3 l s2 r s r s u2 d2 s r s6 R s2 r s2',
    things: [
      { at: 18, side: 1, what: 'slick' },
      { at: [19, 21], side: -1, what: 'slick', last: true },
      { at: [13, 14], side: 1, what: 'cash' },
    ],
  },
  {
    id: 'tidemark',
    song: 'exposure',
    road: 's3 r u s d s2 R u s d s3 r s4 r s l s r s2',
    things: [
      { at: 5, side: -1, what: 'hole' },
      { at: 11, side: 1, what: 'hole' },
      { at: 17, side: 0, what: 'cash' },
      { at: 18, side: -1, what: 'hole', last: true },
    ],
  },
  {
    id: 'low_water',
    song: 'depot',
    road: 's3 r s2 R s2 r s u2 s d2 s2 l2 s4 l s',
    things: [
      { at: 21, side: 1, what: 'soft' },
      { at: [20, 22], side: -1, what: 'soft', last: true },
    ],
  },
  // The Pans: a salt works.
  {
    id: 'crust',
    song: 'print',
    road: 's3 r s5 r s2 b s4 r s3 r s l s r s2',
    things: [
      { at: [5, 6, 7], side: 1, what: 'crust' },
      { at: [5, 6, 7], side: -1, what: 'soft' },
      { at: [15, 16], side: 1, what: 'crust' },
      { at: [15, 16], side: -1, what: 'soft' },
      { at: 19, side: 0, what: 'cash' },
      { at: 20, side: 1, what: 'soft', last: true },
    ],
  },
  {
    id: 'brine',
    song: 'depot',
    road: 's3 r2 s4 l s2 r s2 r s5 r2 L s2',
    things: [
      { at: 6, side: 1, what: 'slick' },
      { at: 8, side: -1, what: 'slick' },
      { at: 14, side: -1, what: 'slick' },
      { at: 18, side: 1, what: 'slick' },
      { at: 20, side: -1, what: 'slick', last: true },
      { at: 10, side: 1, what: 'slick', last: true },
      { at: 19, side: -1, what: 'cash' },
    ],
  },
  {
    id: 'rake',
    song: 'print',
    road: 's3 r s L l s5 l s7 l s b l s2',
    things: [
      { at: 9, side: 0, what: 'rake', beats: 8 },
      { at: 15, side: 0, what: 'rake', beats: 8, from: 0.4 },
      { at: 17, side: 0, what: 'rake', beats: 8, from: 0.7, last: true },
      { at: 13, side: 1, what: 'cash' },
    ],
  },
  {
    id: 'conveyor',
    song: 'depot',
    road: 's3 R s6 r s2 r L s2 r s5 r s2',
    things: [
      { at: [5, 6, 7, 8], side: 1, what: 'belt', push: 9, until: true },
      { at: [5, 6, 7, 8], side: -1, what: 'belt', push: -9, until: true },
      { at: [18, 19, 20], side: -1, what: 'belt', push: 9 },
      { at: [18, 19, 20], side: 1, what: 'belt', push: -9 },
      { at: [5, 6, 7, 8], side: 1, what: 'belt', push: -9, last: true },
      { at: [5, 6, 7, 8], side: -1, what: 'belt', push: 9, last: true },
      { at: 7, side: -1, what: 'cash' },
    ],
  },
  // The Ridge: a wind farm.
  {
    id: 'crosswind',
    song: 'exposure',
    road: 's3 l s u s d l s3 b s L s u s d s l2 s r s2',
    things: [
      { at: [6, 7], side: 0, what: 'gust', push: 9, beats: 8 },
      { at: [18, 19], side: 0, what: 'gust', push: -9, beats: 8, from: 0.5 },
      { at: [11, 12, 13], side: 0, what: 'gust', push: 12, beats: 8, last: true },
      { at: 10, side: -1, what: 'cash' },
    ],
  },
  {
    id: 'blade',
    song: 'home',
    road: 's3 l s3 L s7 l2 s r u d L s2',
    things: [
      { at: [10, 12], side: 1, what: 'blade', beats: 4 },
      { at: [9, 10, 11, 12, 13], side: -1, what: 'soft' },
      { at: 5, side: -1, what: 'blade', beats: 4, from: 0.25, last: true },
      { at: 11, side: -1, what: 'cash' },
    ],
  },
  {
    id: 'washboard',
    song: 'exposure',
    road: 's3 r s b3 s2 r s b2 s r l s R s b r s l s r s2',
    things: [
      { at: 8, side: 1, what: 'cash' },
      { at: [6, 13], side: 1, what: 'soft', last: true },
    ],
  },
  {
    id: 'long_drop',
    song: 'home',
    road: 's3 r u s2 d r s6 r s5 r2 l s2',
    things: [
      { at: [5, 6], side: 1, what: 'hole' },
      { at: [5, 6], side: -1, what: 'soft' },
      { at: 11, side: 0, what: 'cash' },
      { at: 12, side: -1, what: 'hole', last: true },
    ],
  },
  // The Glasshouses, at night.
  {
    id: 'pane',
    song: 'print',
    road: 's3 R s4 r2 s2 L l r s2 R s r s2',
    things: [
      { at: 3, side: 1, what: 'pane' },
      { at: [6, 7], side: -1, what: 'pane' },
      { at: 12, side: -1, what: 'pane' },
      { at: 17, side: 1, what: 'pane' },
      { at: 15, side: 1, what: 'pane', last: true },
      { at: 7, side: -1, what: 'cash' },
    ],
  },
  {
    id: 'sprinkler',
    song: 'print',
    road: 's3 r s2 r s7 r s4 r b r s l s2',
    things: [
      { at: [9, 10, 11], side: 1, what: 'sprinkler', beats: 16 },
      { at: [17, 18], side: -1, what: 'sprinkler', beats: 16 },
      { at: [8, 12], side: -1, what: 'sprinkler', beats: 8, last: true },
      { at: 13, side: 0, what: 'cash' },
    ],
  },
  {
    id: 'two_aisles',
    song: 'print',
    road: 's3 l2 s w5 r s2 L2 s3 l s n3 s2',
    things: [
      { at: [6, 7, 8, 9, 10], side: 0, what: 'soft' },
      { at: [7, 9], side: -1, what: 'cash' },
      { at: [6, 7, 8, 9], side: 1, what: 'belt', push: 4 },
      { at: [16, 17], side: 0, what: 'soft', last: true },
    ],
  },
  {
    id: 'compost',
    song: 'depot',
    road: 's3 L s5 l s2 l s r s2 l r L s L s2',
    things: [
      { at: [5, 6, 7], side: -1, what: 'soft' },
      { at: [10, 11], side: -1, what: 'soft' },
      { at: [16, 17], side: 1, what: 'soft' },
      { at: 6, side: -1, what: 'cash' },
      { at: 8, side: 1, what: 'soft', last: true },
      { at: 21, side: -1, what: 'soft', last: true },
    ],
  },
  // The Mast: a radio station.
  {
    id: 'spiral',
    song: 'home',
    road: 's3 u r s2 r u r s3 l s l s d2 r s2 r s2 r s2',
    things: [
      { at: [5, 6, 9, 10, 11, 12, 13, 14, 15], side: 0, what: 'open' },
      { at: 21, side: 0, what: 'cash' },
      { at: [18, 22], side: 1, what: 'slick', last: true },
    ],
  },
  {
    id: 'woofer',
    song: 'exposure',
    road: 's3 l s6 l s L u s d r s3 l L s2',
    things: [
      { at: [6, 8], side: 1, what: 'woofer', push: 5, beats: 4 },
      { at: 19, side: -1, what: 'woofer', push: 5, beats: 4, from: 0.5 },
      { at: 7, side: -1, what: 'woofer', push: 6, beats: 4, from: 0.5, last: true },
      { at: 9, side: 1, what: 'cash' },
    ],
  },
  {
    id: 'lights_out',
    song: 'home',
    road: 's3 r s2 r b L R l r s2 r s6 r s4',
    things: [
      { at: [6, 7, 8, 9, 10, 11], side: 0, what: 'dark' },
      { at: [16, 17, 18], side: 0, what: 'dark' },
      { at: [12, 13, 14, 15, 19, 20, 21, 22], side: 0, what: 'dark', last: true },
      { at: 17, side: 1, what: 'cash' },
    ],
  },
  {
    id: 'sign_off',
    song: 'home',
    road: 's3 r s u r R u s2 d r s r d r s5 l2 s2',
    things: [
      { at: [9, 10], side: -1, what: 'hole' },
      { at: [18, 19, 20], side: 1, what: 'belt', push: 9 },
      { at: [18, 19, 20], side: -1, what: 'belt', push: -9 },
      { at: 19, side: -1, what: 'cash' },
      { at: 13, side: 1, what: 'woofer', push: 5, beats: 4 },
      { at: 17, side: 1, what: 'blade', beats: 4, last: true },
    ],
  },
];
export const stopOf = id => STOPS.find(s => s.tracks.includes(id));
