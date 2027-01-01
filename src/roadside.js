// ---- What lies and stands on the road, drawn from things.js: each thing is a group of its own, shown and moved as the race has it. ----
function layThings(road) {
  place_.things = [];
  for (const piece of road.pieces)
    piece.things.forEach((thing, k) => {
      const group = new THREE.Group();
      const bag = bags();
      const view = { n: piece.n, k, g: group, live: null };
      THING_VIEWS[thing.what]?.({
        road,
        p: piece,
        t: thing,
        g: group,
        bag,
        view,
        lo: piece.half * (thing.side * 0.55 - 0.45),
        hi: piece.half * (thing.side * 0.55 + 0.45),
        s0: piece.s,
        s1: piece.s + piece.long,
      });
      bag.pour(group);
      group.visible = !thing.last;
      place_.g.add(group);
      place_.things.push(view);
    });
}

function liveThings(race, dt) {
  for (const v of place_.things) {
    const t = race.things[v.n]?.[v.k];
    if (!t) continue;
    v.g.visible = !t.hidden;
    if (!t.hidden) v.live?.(t, race, calm() ? 0 : dt);
  }
}

// Something that stands on the road and moves: its x goes along the road, its z to the right.
function standOn({ road, p: piece, g: group }, a, across, up = 0) {
  const q = spot(road, piece.s + a, across);
  const o = new THREE.Group();
  o.position.set(q.x, q.y + up, q.z);
  o.rotation.y = -q.angle;
  group.add(o);
  return o;
}

function piece_(into, m, geometry, x, y, z, l = 1, h = l, w = l) {
  const o = new THREE.Mesh(geometry, m);
  o.userData.shared = true;
  o.position.set(x, y, z);
  o.scale.set(l, h, w);
  o.castShadow = true;
  into.add(o);
  return o;
}

const stripe = ({ road, bag, s0, s1 }, a, b, up = 0.04, m = [surfaces.arrow, surfaces.dark]) => {
  const n = Math.max(2, Math.round((s1 - s0) / 1.5));
  for (let i = 0; i < n; i++) band(road, bag, m[i % 2], s0 + ((s1 - s0) * i) / n, s0 + ((s1 - s0) * (i + 1)) / n, [a, up], [b, up], 0.8);
};

const spill_ = (site, m, up = 0.03) =>
  band(
    site.road,
    site.bag,
    m,
    site.s0 + 0.5,
    site.s1 - 0.5,
    [site.lo, up],
    [site.hi, up],
    0.8,
    (i, a) => Math.sin(i * 1.7 + a) * 0.3 * Math.min(1, i / 2),
  );
const THING_VIEWS = {
  soft: site => spill_(site, surfaces.soft),
  slick: site => spill_(site, surfaces.slick),
  hole(site) {
    band(site.road, site.bag, surfaces.gone, site.s0 + 0.3, site.s1 - 0.3, [site.lo, 0.03], [site.hi, 0.03]);
    stripe(site, site.lo - 0.15, site.lo + 0.2);
    stripe(site, site.hi - 0.2, site.hi + 0.15);
    for (const a of [site.s0 + 0.1, site.s1 - 0.5])
      band(site.road, site.bag, surfaces.arrow, a, a + 0.4, [site.lo, 0.045], [site.hi, 0.045]);
  },
  // The crust gets darker with every van, and then there is only the hole.
  crust(site) {
    const whole = new THREE.Group();
    const broken = new THREE.Group();
    const m = surfaces.crust.clone();
    const a = bags();
    const b = bags();
    m.userData = surfaces.crust.userData;
    band(site.road, a, m, site.s0, site.s1, [site.lo, 0.035], [site.hi, 0.035], 0.8, i => Math.sin(i * 2.3) * 0.15);
    band(site.road, b, surfaces.gone, site.s0 + 0.2, site.s1 - 0.2, [site.lo, 0.03], [site.hi, 0.03], 0.8, i => Math.sin(i * 2.3) * 0.15);
    a.pour(whole);
    b.pour(broken);
    site.g.add(whole, broken);
    const from = m.color.clone();
    site.view.live = t => {
      whole.visible = !t.open;
      broken.visible = t.open;
      m.color.copy(from).lerp(HUES.dark, (t.passes / 6) * 0.6);
    };
  },
  belt(site) {
    const m = site.t.push > 0 ? surfaces.beltOn : surfaces.beltBack;
    band(site.road, site.bag, m, site.s0, site.s1, [site.lo, 0.035], [site.hi, 0.035]);
    for (const e of [site.lo, site.hi]) band(site.road, site.bag, surfaces.rail, site.s0, site.s1, [e - 0.1, 0.05], [e + 0.1, 0.05]);
  },
  // Wind: a sock on each side, which lifts a moment before the gust comes.
  gust(site) {
    const socks = [-1, 1].map(side => {
      const at = standOn(site, site.p.long / 2, side * (site.p.half + 1.4));
      piece_(at, surfaces.rail, SHAPES.box, 0, 2.2, 0, 0.16, 5.4, 0.16);
      const arm = new THREE.Group();
      arm.position.y = 4.7;
      for (let k = 0; k < 4; k++) {
        const c = piece_(
          arm,
          k % 2 ? surfaces.pale : surfaces.red,
          SHAPES.tube,
          0,
          0,
          (k + 0.5) * 0.75,
          0.95 - k * 0.14,
          0.75,
          0.95 - k * 0.14,
        );
        c.rotation.x = Math.PI / 2;
      }
      arm.rotation.y = site.t.push > 0 ? 0 : Math.PI;
      at.add(arm);
      return arm;
    });
    const streaks = Array.from({ length: 7 }, (_, i) => {
      const at = standOn(site, 1 + i * 1.7, 0, 0.6 + (i % 3) * 0.7);
      const o = piece_(at, surfaces.breeze, SHAPES.box, 0, 0, 0, 0.09, 0.05, 2.6);
      o.castShadow = false;
      return o;
    });
    site.view.live = (t, race, dt) => {
      const f = phase(race, t);
      const on = f < 0.5;
      const soon = f > 0.88;
      const lift = on ? 0 : soon ? 0.5 : 1.15;
      for (const arm of socks) arm.rotation.x = calm() ? lift : THREE.MathUtils.damp(arm.rotation.x, lift, 13, dt); // as fast on every screen
      streaks.forEach((o, i) => {
        o.visible = on;
        o.position.z = Math.sign(t.push) * (((race.time * 1.6 + i * 0.37) % 1) * 2 - 1) * site.p.half;
      });
    };
  },
  // A loudspeaker beside the road, which pushes on the beat, and rings on the road as far as it pushes.
  woofer(site) {
    const side = site.t.side;
    const at = standOn(site, site.p.long / 2, side * (site.p.half + 2.1));
    piece_(at, surfaces.dark, SHAPES.box, 0, 1.7, side * 0.3, 4.4, 4.2, 1.6);
    piece_(at, surfaces.rail, SHAPES.box, 0, 3.9, side * 0.3, 4.6, 0.16, 1.8);
    const cones = [
      [surfaces.red, 3.5, 0],
      [surfaces.dark, 2.9, 0.06],
      [surfaces.red, 1.1, 0.14],
    ].map(([m, d, out]) => {
      const c = piece_(at, m, SHAPES.tube, 0, 1.75, -side * (0.52 + out), d, 0.12, d);
      c.rotation.x = Math.PI / 2;
      return [c, out];
    });
    const waves = [0, 1, 2].map(k => {
      const o = piece_(
        standOn(site, site.p.long / 2, side * site.p.half, 0.06),
        surfaces.breeze,
        SHAPES.box,
        0,
        0,
        0,
        8 - k * 1.4,
        0.03,
        0.3,
      );
      o.castShadow = false;
      return o;
    });
    site.view.live = (t, race) => {
      const f = phase(race, t);
      const kick = Math.max(0, 1 - f * 4);
      for (const [c, out] of cones) c.position.z = -side * (0.52 + out + kick * 0.4);
      waves.forEach((o, k) => {
        const go_ = f * 2.4 - k * 0.12;
        o.visible = go_ > 0 && go_ < 1;
        o.position.z = -side * go_ * site.p.half * 1.6;
      });
    };
  },
  // A blade of a wind wheel, down across its side for half of the time. The road below it is hatched.
  blade(site) {
    for (let k = 0; k < 4; k++)
      band(site.road, site.bag, surfaces.kerb, site.s0 + 3.6 + k * 1.3, site.s0 + 4.2 + k * 1.3, [site.lo, 0.035], [site.hi, 0.035]);
    const side = site.t.side;
    const at = standOn(site, site.p.long / 2, side * (site.p.half + 1.6));
    const long = site.p.half + 0.9;
    piece_(at, surfaces.pale, SHAPES.tube, 0, 2.2, 0, 0.7, 5.4, 0.7);
    piece_(at, surfaces.red, SHAPES.ball, 0, 1.1, 0, 1.2);
    const arm = new THREE.Group();
    arm.position.y = 1.1;
    at.add(arm);
    const b = piece_(arm, surfaces.pale, SHAPES.box, 0, 0, (-side * long) / 2, 0.22, 0.75, long);
    b.rotation.z = 0.25;
    for (const f of [0.35, 0.65, 0.95]) piece_(arm, surfaces.red, SHAPES.box, 0, 0, -side * long * f, 0.26, 0.8, 0.45).rotation.z = 0.25;
    site.view.live = (t, race) => {
      const f = phase(race, t);
      const up = f < 0.5 ? 0 : f < 0.6 ? (f - 0.5) * 10 : f > 0.9 ? (1 - f) * 10 : 1;
      arm.rotation.x = side * up * 1.45;
    };
  },
  // An arm that sweeps from one rail to the other on a beam above the road.
  rake(site) {
    const at = standOn(site, site.p.long / 2, 0);
    const h = site.p.half + 0.8;
    for (const s of [-1, 1]) piece_(at, surfaces.wood, SHAPES.box, 0, 2.3, s * h, 0.5, 5.4, 0.5);
    piece_(at, surfaces.wood, SHAPES.box, 0, 4.9, 0, 0.5, 0.4, h * 2);
    const arm = new THREE.Group();
    at.add(arm);
    piece_(arm, surfaces.rail, SHAPES.box, 0, 2.9, 0, 0.3, 4, 0.3);
    piece_(arm, surfaces.yellow, SHAPES.box, 0, 0.75, 0, 0.8, 1.1, 2.6);
    for (const z of [-0.9, 0, 0.9]) piece_(arm, surfaces.dark, SHAPES.box, 0, 0.75, z, 0.84, 1.12, 0.3);
    for (let k = 0; k < 6; k++) piece_(arm, surfaces.rail, SHAPES.box, 0, 0.12, -1.15 + k * 0.46, 0.2, 0.3, 0.1);
    band(
      site.road,
      site.bag,
      surfaces.arrow,
      site.s0 + site.p.long / 2 - 1.8,
      site.s0 + site.p.long / 2 - 1.5,
      [-site.p.half, 0.035],
      [site.p.half, 0.035],
    );
    band(
      site.road,
      site.bag,
      surfaces.arrow,
      site.s0 + site.p.long / 2 + 1.5,
      site.s0 + site.p.long / 2 + 1.8,
      [-site.p.half, 0.035],
      [site.p.half, 0.035],
    );
    site.view.live = (t, race) => {
      arm.position.z = sweep(race, t, site.p.half);
    };
  },
  pane(site) {
    const mid = (site.lo + site.hi) / 2;
    const wide = site.hi - site.lo + 0.6;
    const at = standOn(site, site.p.long / 2, mid);
    const whole = new THREE.Group();
    const bits = new THREE.Group();
    at.add(whole, bits);
    for (const s of [-1, 1]) piece_(at, surfaces.rail, SHAPES.box, 0, 1.4, (s * wide) / 2, 0.25, 3.1, 0.25);
    piece_(whole, surfaces.glassy, SHAPES.box, 0, 1.4, 0, 0.12, 2.7, wide).castShadow = false;
    for (const y of [0.1, 1.4, 2.75]) piece_(whole, surfaces.rail, SHAPES.box, 0, y, 0, 0.18, 0.12, wide);
    piece_(whole, surfaces.yellow, SHAPES.box, 0, 1.4, 0, 0.16, 0.9, 0.9).rotation.x = Math.PI / 4;
    for (let k = 0; k < 9; k++)
      piece_(bits, surfaces.glassy, SHAPES.box, Math.sin(k * 2.4) * 2, 0.05, Math.cos(k * 1.7) * wide * 0.4, 0.5, 0.05, 0.3).rotation.y = k;
    site.view.live = t => {
      whole.visible = !t.open;
      bits.visible = t.open;
    };
  },
  // Pipes on both sides; the half that they water shines.
  sprinkler(site) {
    const wet = [-1, 1].map(side => {
      const g = new THREE.Group();
      const b = bags();
      band(
        site.road,
        b,
        surfaces.wet,
        site.s0,
        site.s1,
        [site.p.half * (side * 0.55 - 0.45), 0.03],
        [site.p.half * (side * 0.55 + 0.45), 0.03],
      );
      b.pour(g);
      site.g.add(g);
      return g;
    });
    const drops = [-1, 1].map(side => {
      const at = standOn(site, site.p.long / 2, side * (site.p.half + 0.7));
      piece_(at, surfaces.blue, SHAPES.box, 0, 1.6, 0, 0.18, 3.4, 0.18);
      piece_(at, surfaces.blue, SHAPES.box, 0, 3.3, 0, 5, 0.18, 0.18);
      return Array.from({ length: 8 }, (_, i) => {
        const o = piece_(at, surfaces.water, SHAPES.ball, -2.2 + i * 0.63, 0, 0, 0.16, 0.4, 0.16);
        o.castShadow = false;
        return o;
      });
    });
    site.view.live = (t, race) => {
      const on = wetSide(race, t);
      [-1, 1].forEach((side, i) => {
        wet[i].visible = on === side;
        drops[i].forEach((o, k) => {
          const f = (race.time * 1.5 + k * 0.29) % 1;
          o.visible = on === side;
          o.position.y = 3.2 - f * f * 3.1;
          o.position.z = -side * (0.3 + f * site.p.half * 0.9);
        });
      });
    };
  },
  cash(site) {
    const at = standOn(site, site.p.long / 2, site.t.side * site.p.half * 0.55, 0.95);
    for (const [y, r] of [
      [0, 1.5],
      [0.34, 1.2],
    ])
      piece_(at, surfaces.gold, SHAPES.tube, 0, y, 0, r, 0.26, r);
    piece_(at, surfaces.pale, SHAPES.box, 0, 0.62, 0, 0.7, 0.3, 0.24);
    const { y } = at.position;
    site.view.live = (t, race) => {
      site.g.visible = race.time >= t.gone;
      at.rotation.y = race.time * 2;
      at.position.y = y + (calm() ? 0 : Math.sin(race.time * 3) * 0.15);
    };
  },
  // No lamps: a shade over the road, with marks at its edges that shine by themselves.
  dark(site) {
    band(site.road, site.bag, surfaces.shade, site.s0, site.s1, [-site.p.half, 0.05], [site.p.half, 0.05]);
    for (const e of [-1, 1])
      for (let a = 1; a < site.p.long; a += 3)
        band(
          site.road,
          site.bag,
          surfaces.lamp,
          site.s0 + a,
          site.s0 + a + 1.2,
          [e * (site.p.half - 0.55), 0.06],
          [e * (site.p.half - 0.25), 0.06],
        );
  },
  open(site) {
    for (const e of [-1, 1]) stripe(site, e * (site.p.half - 0.1), e * (site.p.half + 0.5), 0.05);
  },
};
