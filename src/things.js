// What stands and moves on a road, tile by tile: each track has one idea of its own. No drawing in here. A thing is
// { at, side, what } in the track's data, and here a copy of it for one race. Everything that moves goes by the race's
// clock alone, in time with the song, so the same race always meets it in the same place.
//   soft slick   ground        hole   no road on this side        crust   holds for six passes, then a hole
//   belt   carries along (push > 0) or back    gust   pushes sideways, most of all in the air    woofer   pushes on the beat
//   rake   an arm that sweeps across           blade  bars its side for half of the time         pane     glass, until it breaks
//   sprinkler   wet on one side, then the other    cash   money on the road      dark open   no lamps, no rails
import { GROUND, covers } from './road.js';

const PASSES = 6;
const AWAY = 20;
const STRUCK = 0.8; // a crust's life; seconds until money lies there again; and until an arm hits again
export const CASH = 500;
export const ready = road => road.pieces.map(p => p.things.map(t => ({ ...t, passes: 0, open: false, gone: 0, hidden: !!t.last })));
// Where in its turn a thing is, from 0 to 1. beats: how many beats of the song one turn takes.
export const phase = (race, t, time = race.time) => {
  const f = time / ((t.beats * race.pulse) / 2) + (t.from ?? 0);
  return f - Math.floor(f);
};

export const sweep = (race, t, half, time) => Math.cos(phase(race, t, time) * Math.PI * 2) * (half - 1.3);
export const wetSide = (race, t, time) => (phase(race, t, time) < 0.5 ? t.side : -t.side);
export const barred = (race, t, time) => (t.what === 'blade' ? phase(race, t, time) < 0.5 : t.what === 'pane' && !t.open);
const list = (race, piece) => race.things[piece.n].filter(t => !t.hidden);
const isHole = t => t.what === 'hole' || (t.what === 'crust' && t.open);

export const holeAt = (race, at) => at.hole || list(race, at.piece).some(t => isHole(t) && covers(at.piece, t.side, at.across));
export function groundOf(race, at) {
  for (const t of list(race, at.piece)) {
    if (GROUND[t.what] && covers(at.piece, t.side, at.across)) return GROUND[t.what];
    if (t.what === 'sprinkler' && covers(at.piece, wetSide(race, t), at.across)) return GROUND.wet;
  }
  return GROUND.road;
}

// What a tile does to a van on it or above it. Returns how much harm it did.
export function meetThings(race, racer, was, dt, tell) {
  const { van, at } = racer;
  const { piece, across } = at;
  const into = at.s - piece.s;
  const low = van.y - at.y < 1;
  const along = [Math.cos(at.angle), Math.sin(at.angle)];
  const push = (f, s) => {
    van.vx += along[0] * f - along[1] * s;
    van.vz += along[1] * f + along[0] * s;
  };
  let harm = 0;
  if (was.piece !== piece && !van.air)
    for (const t of list(race, was.piece))
      if (t.what === 'crust' && !t.open && covers(was.piece, t.side, was.across) && ++t.passes === PASSES) {
        t.open = true;
        tell('broke', { n: was.piece.n, side: t.side });
      }
  for (const thing of list(race, piece)) {
    const on = covers(piece, thing.side, across);
    if (thing.what === 'belt' && on && !van.air) push(thing.push * dt, 0);
    if (thing.what === 'gust' && phase(race, thing) < 0.5) push(0, thing.push * (van.air ? 1 : 0.25) * dt);
    if (thing.what === 'woofer' && phase(race, thing) < phase(race, thing, race.time - dt)) {
      push(0, -thing.side * thing.push);
      tell('boom', { n: piece.n });
    }
    if (thing.what === 'cash' && on && low && race.time >= thing.gone && Math.abs(into - piece.long / 2) < 2.4) {
      thing.gone = race.time + AWAY;
      racer.money += CASH;
      tell('cash');
    }
    const arm = thing.what === 'rake' ? sweep(race, thing, piece.half) : null;
    if (
      !low ||
      racer.struck > 0 ||
      Math.abs(into - piece.long / 2) > 1.5 ||
      !(arm !== null ? Math.abs(across - arm) < 1.7 : barred(race, thing) && on)
    )
      continue;
    racer.struck = STRUCK;
    van.vx *= 0.55;
    van.vz *= 0.55;
    harm += 8;
    const side = arm !== null ? -Math.sign(Math.sin(phase(race, thing) * Math.PI * 2)) : -thing.side;
    if (thing.what === 'pane') {
      thing.open = true;
      tell('glass', { n: piece.n, side: thing.side });
    } else {
      push(0, side * 5);
      tell('struck', { n: piece.n, with: thing.what });
    }
  }
  return harm;
}

// A shot goes through glass, and leaves the way open.
export function shotMeets(race, at) {
  for (const t of list(race, at.piece))
    if (t.what === 'pane' && !t.open && covers(at.piece, t.side, at.across, 1)) {
      t.open = true;
      race.events.push({ what: 'glass', who: null, n: at.piece.n, side: t.side });
    }
}

// Where on a tile not to be at that time: a list of { across, wide }, for the drivers without hands.
export function avoid(race, piece, time) {
  const mid = side => ({ across: side * piece.half * 0.55, wide: piece.half * 0.45 });
  return list(race, piece).flatMap(t => {
    if (t.what === 'rake') return [{ across: sweep(race, t, piece.half, time), wide: 1.6 }];
    if (t.what === 'sprinkler') return [mid(wetSide(race, t, time))];
    return isHole(t) || barred(race, t, time) || (t.last && (GROUND[t.what] || t.push < 0)) ? [mid(t.side)] : [];
  });
}

// The last lap changes one thing: what was waiting for it comes, and what was only there until then goes.
export function change(race) {
  if (race.changed) return;
  race.changed = true;
  let any = false;
  for (const tile of race.things)
    for (const t of tile)
      if (t.last || t.until) {
        t.hidden = !t.last;
        t.open = false;
        any = true;
      }
  if (any) race.events.push({ what: 'change', who: null });
}
