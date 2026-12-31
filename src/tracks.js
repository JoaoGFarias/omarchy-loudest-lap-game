// The tracks, as data: the road is read by road.js. `things` lie on a tile (at), on its left (-1), middle (0) or right (1).
export const LAPS = 4;
export const TRACKS = [
  { id: 'plughole', song: 'exposure', road: 's5 R s u s r s3 b s3 R s d s r s2', things: [{ at: 6, side: -1, what: 'soft' }] },
  { id: 'low_water', song: 'depot', road: 's3 r s2 R s2 r s u2 s d2 s2 l2 s4 l s', things: [{ at: 21, side: 1, what: 'soft' }] },
];
