// ---- The five stops: their colours, their land, and what stands on it. The Drain is in scene.js; the other four are here. ----
const TINTS = {
  drain: {},
  pans: {
    mud: blendOf(blendOf(BG, FG, DARK ? 0.42 : 0.06), '#ffffff', DARK ? 0.14 : 0.35),
    damp: blendOf(blendOf(BG, PALETTE.red, 0.28), FG, 0.12),
    water: blendOf(BG, blendOf(PALETTE.red, PALETTE.magenta, 0.45), DARK ? 0.5 : 0.42),
  },
  ridge: {
    mud: blendOf(blendOf(BG, PALETTE.green, DARK ? 0.36 : 0.42), PALETTE.yellow, 0.12),
    damp: blendOf(blendOf(BG, PALETTE.orange, 0.3), HUES.dark, 0.3),
  },
  glass: {
    mud: blendOf(blendOf(BG, PALETTE.green, DARK ? 0.17 : 0.25), HUES.dark, DARK ? 0.25 : 0.12),
    damp: blendOf(blendOf(BG, PALETTE.orange, 0.32), '#000000', DARK ? 0.3 : 0.4),
  },
  mast: { mud: blendOf(blendOf(BG, PALETTE.magenta, DARK ? 0.2 : 0.16), FG, DARK ? 0.1 : 0.2), damp: blendOf(BG, HUES.dark, 0.5) },
};

const USUAL = Object.fromEntries(['mud', 'damp', 'water'].map(k => [k, HUES[k].clone()]));
const LIGHT_OF = { drain: 1, pans: 1.08, ridge: 1, glass: DARK ? 0.5 : 0.82, mast: DARK ? 0.62 : 0.85 };
let dressed = null;
let sunny = null;
// The colours of a stop, before its first track is built.
function dressFor(stop) {
  if (dressed === stop) return;
  dressed = stop;
  sunny ??= sun.intensity;
  sun.intensity = sunny * LIGHT_OF[stop];
  for (const k of Object.keys(USUAL)) HUES[k].copy(TINTS[stop][k] ?? USUAL[k]);
  DUST.copy(HUES.mud).lerp(WHITE, 0.25);
  materials(stop);
}

const WHITE = new THREE.Color('#ffffff');

// A free place off the road, or null.
function anywhere(room, far = 26) {
  const { box, roll, off, taken = [] } = place_;
  for (let k = 0; k < 40; k++) {
    const x = box.x0 - far + roll() * (box.x1 - box.x0 + far * 2);
    const z = box.z0 - far + roll() * (box.z1 - box.z0 + far * 1.7);
    if (off(x, z) > HALF + 1.4 + room && !taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + room)) return [x, z];
  }
  return null;
}

const settleAt = (x, z, r) => (place_.taken ??= []).push([x, z, r]);
function scatter(n, room, put) {
  for (let k = 0; k < n; k++) {
    const at = anywhere(room);
    if (at) {
      settleAt(...at, room);
      put(at[0], landAt(...at), at[1], k);
    }
  }
}

const stand_ = (m, shape, ...where) => place_.still.put(surfaces[m], SHAPES[shape], place(...where));
function tree(x, y, z, k) {
  const h = 3 + place_.roll() * 2.4;
  stand_('wood', 'box', x, y + 0.6, z, 0, 0.35, 1.6, 0.35);
  for (let n = 0; n < 3; n++)
    stand_('moss', 'cone', x, y + 1.6 + n * h * 0.24, z, k + n, h * (0.62 - n * 0.14), h * 0.52, h * (0.62 - n * 0.14));
}

function stones(n) {
  scatter(n, 1, (x, y, z) => {
    const s = 0.5 + place_.roll() ** 3 * 2.2;
    place_.still.put(surfaces.rock, SHAPES.rock, place(x, y + s * 0.15, z, place_.roll() * 6, s * 1.4, s * 0.8, s, place_.roll()));
  });
}

// A hut with a gable roof: two boards that lean on each other.
function hut(x, z, turn, l, w, h, wall = 'wall', roof = 'roof') {
  const y = landAt(x, z) - 0.3;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  stand_(wall, 'box', x, y + h / 2, z, turn, l, h, w);
  for (const e of [-1, 1])
    place_.still.put(
      surfaces[roof],
      SHAPES.box,
      place(x - s * e * w * 0.27, y + h + w * 0.2, z + c * e * w * 0.27, turn, l + 0.7, 0.22, w * 0.72, 0, e * 0.62),
    );
  stand_(wall, 'box', x, y + h + w * 0.1, z, turn, l * 0.96, w * 0.26, w * 0.45);
  stand_('dark', 'box', x - s * w * 0.5, y + h * 0.38, z + c * w * 0.5, turn, 1.2, h * 0.72, 0.12);
}

const SCENES = {
  // The Pans: salt in heaps, brine in basins, and the belt that carries one to the other.
  pans() {
    const {
      open: [a, b, ...more],
      box,
    } = place_;
    place_.eye = a;
    const heap = (x, z, d) => {
      stand_('salt', 'cone', x, landAt(x, z) + d * 0.27, z, 1, d, d * 0.6, d);
      settleAt(x, z, d / 2);
    };
    const big = Math.min(16, a.r * 1.4);
    heap(a.x, a.z, big);
    const run = big * 0.62;
    place_.still.put(
      surfaces.wood,
      SHAPES.box,
      place(a.x + run * 0.62, big * 0.36, a.z + run * 0.62, Math.PI / 4, run * 1.7, 0.4, 1.5, -0.5),
    );
    for (const f of [0.35, 0.7, 1])
      stand_(
        'rail',
        'box',
        a.x + run * f * 1.05,
        big * 0.24 * (1.25 - f),
        a.z + run * f * 1.05,
        Math.PI / 4,
        0.3,
        big * 0.52 * (1.3 - f),
        1.7,
      );
    // Basins in a row, each a little redder than the last: that is how the salt comes.
    const basin = (x, z, l, w, m) => {
      settleAt(x, z, Math.max(l, w) * 0.62);
      const y = landAt(x, z) + 0.12;
      stand_(m, 'box', x, y, z, 0, l, 0.12, w);
      for (const [dx, dz, sx, sz] of [
        [0, w / 2, l, 0.35],
        [0, -w / 2, l, 0.35],
        [l / 2, 0, 0.35, w],
        [-l / 2, 0, 0.35, w],
      ])
        stand_('wood', 'box', x + dx, y + 0.12, z + dz, 0, sx + 0.35, 0.4, sz + (dz ? 0 : 0.35));
    };
    for (const [o, n] of [[b, 0], ...more.map((o, i) => [o, i + 1])])
      if (o.r > 5) {
        const w = o.r * 0.85;
        basin(o.x - w * 0.52, o.z, w, w * 1.2, 'water');
        basin(o.x + w * 0.56, o.z, w * 0.9, w * 1.2, n % 2 ? 'rose' : 'brine');
      }
    for (let k = 0; k < 5; k++) {
      basin(box.x0 - 14 - (k % 2) * 13, box.z0 + 4 + k * 13, 11, 9, ['water', 'rose', 'brine'][k % 3]);
      basin(box.x0 + 8 + k * 15, box.z0 - 17, 12, 9, ['brine', 'water', 'rose'][k % 3]);
    }
    hut(box.x0 + 10, box.z0 - 31, 0, 22, 8, 5, 'wood');
    hut(box.x0 + 44, box.z0 - 33, 0, 16, 8, 6, 'wood');
    scatter(15, 2, (x, y, z) => stand_('salt', 'cone', x, y + 0.9, z, 1, 3.4, 2, 3.4));
    scatter(8, 1.4, (x, y, z, k) => {
      for (let n = 0; n < 3; n++)
        stand_('pale', 'box', x + (n - 1) * 0.9 * (n < 2 ? 1 : 0), y + 0.35 + (n === 2 ? 0.6 : 0), z, k, 1.1, 0.6, 0.8);
    });
    // Rakes stuck in the ground, and carts left where somebody had enough of it.
    scatter(9, 1, (x, y, z, k) => {
      stand_('wood', 'box', x, y + 1.4, z, k, 0.12, 3, 0.12, 0.2);
      stand_('wood', 'box', x + 0.3, y + 2.8, z, k, 0.16, 0.16, 1.5);
    });
    scatter(5, 2, (x, y, z, k) => {
      stand_('red', 'box', x, y + 1, z, k, 2.4, 0.9, 1.4);
      stand_('salt', 'ball', x, y + 1.4, z, k, 2, 0.9, 1.2);
      for (const s of [-1, 1])
        stand_('dark', 'tyre', x - Math.sin(k) * s * 0.8, y + 0.4, z + Math.cos(k) * s * 0.8, k, 1, 1, 1, 0, Math.PI / 2);
    });
    stones(16);
  },
  // The Ridge: wind wheels on green hills, and sheep that have seen it all.
  ridge() {
    const {
      open: [a, b, ...more],
      g: group,
      roll,
    } = place_;
    place_.eye = a;
    const wheel_ = (x, z, high, r, turn, pace) => {
      const y = landAt(x, z) - 0.5;
      settleAt(x, z, 2.5);
      stand_('pale', 'tube', x, y + high / 2, z, 0, 1, high, 1);
      stand_('side', 'tube', x, y + 0.4, z, 0, 3.4, 1, 3.4);
      stand_('pale', 'box', x, y + high, z, turn, 2.6, 1.1, 1.1);
      const hub = new THREE.Group();
      hub.position.set(x + Math.cos(turn) * 1.6, y + high, z + Math.sin(turn) * 1.6);
      hub.rotation.y = -turn;
      const spin = new THREE.Group();
      hub.add(spin);
      piece_(spin, surfaces.red, SHAPES.ball, 0, 0, 0, 1);
      for (let k = 0; k < 3; k++) {
        const arm = new THREE.Group();
        arm.rotation.x = (k * Math.PI * 2) / 3;
        piece_(arm, surfaces.pale, SHAPES.box, 0, r / 2, 0, 0.16, r, 0.75);
        piece_(arm, surfaces.red, SHAPES.box, 0, r * 0.94, 0, 0.18, r * 0.12, 0.78);
        spin.add(arm);
      }
      group.add(hub);
      place_.spin.push(dt => {
        spin.rotation.x += dt * pace;
      });
    };
    wheel_(a.x, a.z, 13, Math.min(8, 4 + a.r * 0.4), 0.8, 1.5);
    if (b.r > 5) wheel_(b.x, b.z, 10, 5.5, 0.8, 1.9);
    scatter(5, 5, (x, y, z, k) => wheel_(x, z, 9 + (k % 3) * 2, 5.5, 0.8, 1.3 + k * 0.14));
    for (const o of more)
      if (o.r > 5) {
        stand_('wall', 'box', o.x, landAt(o.x, o.z) + 0.4, o.z, 0.5, o.r, 1, 0.7);
        settleAt(o.x, o.z, 2);
      }
    scatter(12, 1.4, (x, y, z, k) => {
      const c = Math.cos(k);
      const s = Math.sin(k);
      stand_('salt', 'ball', x, y + 0.95, z, k, 1.7, 1.15, 1.1);
      stand_('dark', 'ball', x + c * 0.95, y + 1.15, z + s * 0.95, k, 0.7, 0.55, 0.5);
      for (const f of [-0.4, 0.4]) stand_('dark', 'box', x + c * f, y + 0.25, z + s * f, k, 0.16, 0.7, 0.5);
    });
    scatter(9, 1.6, (x, y, z, k) => place_.still.put(surfaces.straw, SHAPES.tube, place(x, y + 0.8, z, k, 1.8, 1.8, 1.8, Math.PI / 2)));
    scatter(34, 1.5, tree);
    stones(26);
    // Dry walls that run over the hills as if there had never been a road.
    scatter(7, 4, (x, y, z, k) => {
      const turn = roll() * 3;
      for (let n = -4; n <= 4; n++) {
        const qx = x + Math.cos(turn) * n * 1.7;
        const qz = z + Math.sin(turn) * n * 1.7;
        if (place_.off(qx, qz) > HALF + 2) stand_('rock', 'box', qx, landAt(qx, qz) + 0.4, qz, turn, 1.8, 1 + ((n * n) % 3) * 0.12, 0.7);
      }
    });
  },
  // The Glasshouses, at night: light from inside, and things that grow in it.
  glass() {
    const {
      open: [a, b, ...more],
      g: group,
      box,
      roll,
    } = place_;
    place_.eye = a;
    const panes = [];
    const glassed = (geometry, x, y, z, turn, sx, sy, sz, roll_ = 0) => {
      const o = new THREE.Mesh(geometry, surfaces.warm);
      o.userData.shared = true;
      o.position.set(x, y, z);
      o.rotation.set(roll_, -turn, 0, 'YXZ');
      o.scale.set(sx, sy, sz);
      o.renderOrder = 4;
      group.add(o);
      panes.push(o);
    };
    const house_ = (x, z, turn, long, wide) => {
      settleAt(x, z, Math.hypot(long, wide) / 2);
      const y = landAt(x, z) - 0.2;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const h = 3;
      const at = (f, t) => [x + c * f - s * t, z + s * f + c * t];
      stand_('side', 'box', x, y + 0.35, z, turn, long, 0.8, wide);
      for (let row = -1; row <= 1; row++)
        for (let f = -long / 2 + 1; f < long / 2; f += 1.5) {
          const [px, pz] = at(f, row * wide * 0.29);
          stand_(row ? 'moss' : 'leaf', row ? 'ball' : 'cone', px, y + 1.35 + roll() * 0.3, pz, f, 1.2, 1.4 + roll(), 1.2);
          if (roll() < 0.4) stand_(roll() < 0.5 ? 'red' : 'yellow', 'ball', px + 0.3, y + 1.8, pz + 0.4, 0, 0.4);
        }
      glassed(SHAPES.box, x, y + 0.7 + h / 2, z, turn, long, h, wide);
      for (const e of [-1, 1]) {
        const [rx, rz] = at(0, e * wide * 0.25);
        glassed(SHAPES.box, rx, y + 0.7 + h + wide * 0.14, rz, turn, long, 0.1, wide * 0.58, e * 0.52);
      }
      for (let f = -long / 2; f <= long / 2 + 0.1; f += long / Math.round(long / 3))
        for (const e of [-1, 1]) {
          const [px, pz] = at(f, (e * wide) / 2);
          const [rx, rz] = at(f, e * wide * 0.25);
          stand_('rail', 'box', px, y + 0.7 + h / 2, pz, turn, 0.16, h, 0.16);
          place_.still.put(
            surfaces.rail,
            SHAPES.box,
            place(rx, y + 0.76 + h + wide * 0.14, rz, turn, 0.16, 0.16, wide * 0.58, 0, e * 0.52),
          );
        }
      stand_('rail', 'box', x, y + 0.75 + h + wide * 0.28, z, turn, long, 0.18, 0.18);
    };
    // The palm house: a dome in the middle of it all.
    const r = Math.min(7.5, a.r * 0.8);
    const y = landAt(a.x, a.z) - 0.2;
    settleAt(a.x, a.z, r);
    stand_('side', 'tube', a.x, y + 0.6, a.z, 0, r * 2.1, 1.4, r * 2.1);
    glassed(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), a.x, y + 1.2, a.z, 0, r, r * 0.95, r);
    panes.at(-1).userData.shared = false;
    for (let k = 0; k < 10; k++)
      for (let n = 0; n < 6; n++) {
        const t = (k / 10) * Math.PI * 2;
        const u = (((n + 0.5) / 6) * Math.PI) / 2;
        place_.still.put(
          surfaces.rail,
          SHAPES.box,
          place(
            a.x + Math.cos(t) * Math.cos(u) * r,
            y + 1.2 + Math.sin(u) * r * 0.95,
            a.z + Math.sin(t) * Math.cos(u) * r,
            t,
            0.14,
            r * 0.28,
            0.14,
            u,
          ),
        );
      }
    stand_('wood', 'tube', a.x, y + r * 0.35, a.z, 0, 0.5, r * 0.7, 0.5);
    for (let k = 0; k < 7; k++)
      stand_(
        'moss',
        'cone',
        a.x + Math.cos(k * 0.9) * r * 0.24,
        y + r * 0.68,
        a.z + Math.sin(k * 0.9) * r * 0.24,
        k * 0.9,
        0.7,
        r * 0.6,
        0.5,
        -1.35,
      );
    for (const o of [b, ...more]) if (o.r > 5) house_(o.x, o.z, 0, Math.min(16, o.r * 1.5), Math.min(7, o.r * 0.8));
    for (let k = 0; k < 5; k++) {
      house_(box.x0 + 2 + k * 21, box.z0 - 18, 0, 17, 7);
      house_(box.x0 - 17, box.z0 + 6 + k * 20, Math.PI / 2, 16, 7);
    }
    // Beds, pots, and heaps that will be earth one day.
    scatter(16, 2, (x, y0, z, k) => {
      stand_('wood', 'box', x, y0 + 0.3, z, (k % 2) * 1.57, 3.6, 0.7, 1.4);
      for (let n = -1; n <= 1; n++)
        stand_(k % 3 ? 'moss' : 'leaf', 'ball', x + (k % 2 ? 0 : n * 1.1), y0 + 1, z + (k % 2 ? n * 1.1 : 0), n, 1.1);
    });
    scatter(9, 2, (x, y0, z) => stand_('damp', 'cone', x, y0 + 0.7, z, 1, 4, 1.7, 4));
    scatter(14, 0.8, (x, y0, z, k) => {
      stand_('red', 'tube', x, y0 + 0.4, z, 0, 0.9, 0.9, 0.9);
      stand_('leaf', 'ball', x, y0 + 1.2, z, k, 1);
    });
  },
  // The Mast: a radio station on a bare hill, late.
  mast() {
    const {
      open: [a, b, ...more],
      g: group,
      box,
    } = place_;
    place_.eye = a;
    const high = 21;
    const wide = Math.min(6, a.r * 0.8);
    const y = landAt(a.x, a.z) - 0.5;
    const at = (k, f) => {
      const t = (k * Math.PI) / 2 + Math.PI / 4;
      const d = wide * 0.7 * (1 - f * 0.88);
      return [a.x + Math.cos(t) * d, y + f * high, a.z + Math.sin(t) * d];
    };
    settleAt(a.x, a.z, wide);
    const strut = (p, q, m, thick) => {
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const long = Math.hypot(...d);
      const flat = Math.hypot(d[0], d[2]);
      place_.still.put(
        surfaces[m],
        SHAPES.box,
        place((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.atan2(d[2], d[0]), long, thick, thick, Math.atan2(d[1], flat)),
      );
    };
    for (let n = 0; n < 8; n++)
      for (let k = 0; k < 4; k++) {
        const f = n / 8;
        const e = (n + 1) / 8;
        const m = n % 2 ? 'pale' : 'red';
        strut(at(k, f), at(k, e), m, 0.32);
        strut(at(k, f), at(k + 1, e), 'rail', 0.14);
        strut(at(k, e), at(k + 1, e), m, 0.16);
      }
    stand_('rail', 'box', a.x, y + high + 2, a.z, 0, 0.18, 5, 0.18);
    const lamps = [[a.x, y + high + 4.6, a.z, 0.9], ...[0, 1, 2, 3].map(k => [...at(k, 0.52), 0.6])].map(([x, h, z, d]) => {
      const o = new THREE.Mesh(SHAPES.ball, surfaces.alarm);
      o.userData.shared = true;
      o.position.set(x, h, z);
      o.scale.setScalar(d);
      group.add(o);
      return o;
    });
    let clock_ = 0;
    place_.spin.push(dt => {
      clock_ += dt;
      const on = clock_ % 2 < 1.1;
      for (const o of lamps) o.scale.setScalar((o === lamps[0] ? 0.9 : 0.6) * (on ? 1 : 0.55));
    });
    const dish = (x, z, d, turn) => {
      const h = landAt(x, z);
      settleAt(x, z, d * 0.6);
      stand_('side', 'box', x, h + d * 0.2, z, turn, d * 0.3, d * 0.55, d * 0.3);
      const o = new THREE.Mesh(BOWL, surfaces.pale);
      o.userData.shared = true;
      o.castShadow = true;
      o.position.set(x, h + d * 0.75, z);
      o.rotation.set(0, -turn, -1.0, 'YXZ');
      o.scale.setScalar(d);
      group.add(o);
      piece_(o, surfaces.red, SHAPES.ball, 0, 0.42, 0, 0.1);
      piece_(o, surfaces.rail, SHAPES.box, 0, 0.22, 0, 0.03, 0.42, 0.03);
    };
    for (const [i, o] of [b, ...more].entries())
      if (o.r > 4.5) {
        if (i % 2) dish(o.x, o.z, Math.min(8, o.r * 0.9), 0.7 + i);
        else {
          hut(o.x, o.z, 0.15, Math.min(11, o.r * 1.1), Math.min(6, o.r * 0.6), 4, 'wall', 'dark');
          settleAt(o.x, o.z, o.r * 0.6);
          stand_('lamp', 'box', o.x + 2, landAt(o.x, o.z) + 2, o.z + Math.min(6, o.r * 0.6) / 2 + 0.05, 0.15, 1.6, 1, 0.12);
        }
      }
    hut(box.x0 + 18, box.z0 - 18, 0, 26, 9, 5, 'wall', 'dark');
    for (let k = 0; k < 6; k++) stand_('lamp', 'box', box.x0 + 8 + k * 4, 2.9, box.z0 - 13.45, 0, 2, 1.2, 0.12);
    scatter(5, 4, (x, _, z, k) => dish(x, z, 4 + (k % 3), 0.6 + k * 0.3));
    scatter(7, 2, (x, h, z, k) => {
      stand_('wood', 'tube', x, h + 1, z, k, 2.4, 1.1, 2.4, 1.57);
      for (const e of [-0.6, 0.6]) stand_('rail', 'tube', x + Math.cos(k) * e, h + 1, z + Math.sin(k) * e, k, 3, 0.12, 3, 1.57);
    });
    scatter(8, 1.4, (x, h, z, k) => {
      stand_('rail', 'box', x, h + 2, z, 0, 0.16, 4.4, 0.16);
      for (const t of [0, 2, 4])
        stand_('dark', 'cone', x + Math.cos(t + k) * 0.7, h + 4.1, z + Math.sin(t + k) * 0.7, t + k, 1, 1.4, 1, 1.57);
    });
    scatter(16, 1.5, tree);
    stones(60);
  },
};

const BOWL = new THREE.LatheGeometry(
  [
    [0.02, 0],
    [0.18, 0.03],
    [0.34, 0.11],
    [0.46, 0.22],
    [0.5, 0.3],
    [0.47, 0.29],
    [0.33, 0.14],
    [0.02, 0.04],
  ].map(([r, y]) => new THREE.Vector2(r, y)),
  28,
);
// The land of the other stops: level by the road, and beyond it what the place is like.
const LANDS = {
  pans: (x, z, d) => wobble(x * 1.4, z * 1.4) * 0.1 * Math.min(1, Math.max(0, d - 7) / 8),
  ridge: (x, z, d, back) =>
    (wobble(x * 0.55, z * 0.55) + 0.9) * 1.5 * Math.min(1, Math.max(0, d - 10) / 16) + Math.max(0, back - 14) ** 1.25 * 0.16,
  glass: (x, z, d) => wobble(x, z) * 0.12 * Math.min(1, Math.max(0, d - 6) / 8),
  mast: (x, z, d, back) => wobble(x * 1.2, z * 1.2) * 0.5 * Math.min(1, Math.max(0, d - 9) / 10) - Math.max(0, d - 26) ** 1.2 * 0.22,
};
