// ---- What is seen of a race: vans, their tags, shots and traps, the rings round the players, and the camera. ----
const TAGS = { guitar: '▲', bass: '■', drums: '●', keys: '◆' };
const VIEW_FROM = (down => new THREE.Vector3(Math.cos(down) * Math.SQRT1_2, Math.sin(down), Math.cos(down) * Math.SQRT1_2))(
  (40 * Math.PI) / 180,
);
// The shape of a driver, drawn: the same over the van, on the map and in the lists.
function sign(ink, part, x, y, r, color) {
  ink.fillStyle = color;
  ink.beginPath();
  if (part === 'drums') ink.arc(x, y, r, 0, 7);
  else if (part === 'bass') ink.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else
    (part === 'keys'
      ? [
          [0, -1.2],
          [1.2, 0],
          [0, 1.2],
          [-1.2, 0],
        ]
      : [
          [0, -1.15],
          [1.1, 0.8],
          [-1.1, 0.8],
        ]
    ).forEach(([a, b], i) => ink[i ? 'lineTo' : 'moveTo'](x + a * r, y + b * r));
  ink.closePath();
  ink.fill();
}

function tagView(part) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: painter(64, 64, ink => {
        sign(ink, part, 32, 34, 25, PALETTE.background);
        sign(ink, part, 32, 34, 18, PALETTE[TINT[part]]);
      }),
      depthTest: false,
      transparent: true,
      fog: false,
    }),
  );
  sprite.scale.setScalar(1.7);
  sprite.position.y = 5;
  sprite.renderOrder = 9;
  return sprite;
}

const flatOn = (color, opacity, more) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
    ...more,
  });
function ringView() {
  // The ring round the van, with a nose that says which way it looks; and where it will come down.
  const ring = new THREE.Group();
  const nose = new THREE.Shape();
  nose.moveTo(4.3, 0);
  nose.lineTo(3.2, 0.75);
  nose.lineTo(3.2, -0.75);
  nose.closePath();
  ring.add(
    new THREE.Mesh(new THREE.RingGeometry(2.75, 2.98, 48).rotateX(-Math.PI / 2), flatOn(PALETTE.accent, 0.85)),
    new THREE.Mesh(new THREE.ShapeGeometry(nose).rotateX(-Math.PI / 2), flatOn(PALETTE.accent, 0.95)),
  );
  const spotMark = (ring.spot = new THREE.Group());
  spotMark.add(
    new THREE.Mesh(new THREE.CircleGeometry(1.5, 28).rotateX(-Math.PI / 2), flatOn('#000000', 0.38)),
    new THREE.Mesh(new THREE.RingGeometry(1.9, 2.15, 36).rotateX(-Math.PI / 2), flatOn(PALETTE.yellow, 0.9)),
  );
  if (DARK)
    ring.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(15, 9).rotateX(-Math.PI / 2).translate(9.6, 0.05, 0),
        new THREE.MeshBasicMaterial({
          map: painter(256, 128, (ink, w, h) => {
            ink.fillStyle = '#000000';
            ink.fillRect(0, 0, w, h);
            ink.filter = 'blur(9px)';
            for (const y of [50, 78]) {
              const f = ink.createLinearGradient(0, 0, w, 0);
              f.addColorStop(0, '#8d8468');
              f.addColorStop(0.5, '#3b372b');
              f.addColorStop(0.95, '#000000');
              ink.fillStyle = f;
              ink.beginPath();
              ink.moveTo(8, y - 7);
              ink.lineTo(w, y - 40);
              ink.lineTo(w, y + 40);
              ink.lineTo(8, y + 7);
              ink.fill();
            }
          }),
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
      ),
    );
  for (const o of [...ring.children, ...spotMark.children]) o.renderOrder = 1;
  scene.add(ring, spotMark);
  return ring;
}

function drawRings(more) {
  while (rings.length < seats.length) rings.push(ringView());
  rings.forEach((ring, n) => {
    const seat = seats[n];
    const spotMark = ring.spot;
    ring.visible = spotMark.visible = false;
    if (!seat || seat.me.down) return;
    const { van, at } = seat.me;
    const model = vans[seat.i];
    const face = Math.cos(van.angle - at.angle);
    ring.visible = true;
    ring.position.set(model.position.x, van.air ? at.y : model.position.y, model.position.z);
    ring.rotation.set(0, -van.angle, Math.atan(at.slope) * face, 'YXZ');
    ring.children[0].visible = ring.children[1].visible = state !== 'title';
    // In the air: a dark spot below it, and a ring where it will come down.
    spotMark.visible = van.air && van.high > 0.08 && !seat.me.off;
    if (!spotMark.visible) return;
    const [blob, goal] = spotMark.children;
    blob.position.set(model.position.x, at.y + 0.05, model.position.z);
    blob.rotation.z = Math.atan(at.slope) * face;
    let px = van.x;
    let py = van.y;
    let pz = van.z;
    let vy = van.vy;
    let o = at;
    for (let k = 0; k < 40 && (k < 2 || py > o.y); k++) {
      vy -= FALL * 0.05;
      py += vy * 0.05;
      px += van.vx * 0.05;
      pz += van.vz * 0.05;
      o = onRoad(race.road, px, pz, o.piece.n);
    }
    goal.position.set(px, o.y + 0.06, pz);
  });
}

function drawVan(model, racer, dt, more, live) {
  const { van, at } = racer;
  const damp = (a, b, k) => THREE.MathUtils.damp(a, b, k, dt);
  more = racer.down ? 0 : more;
  const pace = ahead(van);
  const side = slide(van);
  const x = van.x + van.vx * more;
  const z = van.z + van.vz * more;
  const y = van.y + (van.air ? van.vy * more : 0);
  const face = Math.cos(van.angle - at.angle);
  const tip = van.air ? clamp(van.vy * 0.035, -0.3, 0.3) : Math.atan(at.slope) * face;
  const push = dt ? (pace - (model.was ?? pace)) / dt : 0;
  model.was = pace;
  model.tip = damp(model.tip, tip, van.air ? 5 : 16);
  model.lean = damp(model.lean, racer.wrecked ? 0.5 : clamp(side * 0.03 - van.spin * pace * 0.0042, -0.2, 0.2), 9);
  model.pushed = damp(model.pushed, clamp(push * 0.004, -0.09, 0.07), 7);
  model.press = damp(model.press, racer.wrecked ? -0.6 : 0, 6.5);
  // Just back on the road it flickers: nobody can touch it yet.
  model.visible = !(racer.safe > 0 && !calm() && Math.floor(racer.safe * 9) % 2);
  model.tag.visible =
    ((live && state === 'playing') || (inEnd() && (ended.sort === 'concert' || racer === ended.who))) &&
    race.racers.length > 1 &&
    !racer.down;
  model.position.set(x, y, z);
  model.rotation.set(0, -(van.angle + van.spin * more), model.tip, 'YXZ');
  model.body.position.y =
    model.lift +
    model.press * 0.3 +
    (van.air ? 0.1 : 0) +
    (live && !calm() ? Math.sin(race.time * 31 + racer.i) * 0.012 * Math.min(1, Math.abs(pace) / 8) : 0);
  model.body.rotation.set(-model.lean, 0, model.pushed, 'YXZ');
  model.turned = damp(
    model.turned ?? 0,
    clamp(van.spin / 2.4, -1, 1) * 0.5 - (Math.abs(side) > 1.5 ? clamp(side * 0.05, -0.35, 0.35) * -1 : 0),
    14,
  );
  model.wheels.forEach(({ hub, roll }, i) => {
    if (i < 2) hub.rotation.y = -model.turned;
    hub.position.y = model.high - (van.air ? 0.13 : 0);
    roll.rotation.z -= (pace * dt) / 0.4;
  });
  const loud_ = (state === 'playing' || inEnd()) && !racer.down ? (inEnd() && calm() ? 1 : beat[racer.part]) : 0;
  model.cone.emissiveIntensity = 0.15 + loud_ * 0.8;
  if (!calm()) for (const c of model.cones) c.position.x = 0.78 + loud_ * 0.05;
  model.scrape = Math.max(0, model.scrape - dt);
  if (!live || !dt) return;
  if (racer.wrecked || racer.health < racer.full * 0.35) {
    if (Math.random() < (racer.wrecked ? 0.6 : 0.2)) puff(x, y + 1.6, z, 1, SMOKE, { speed: 0.8, size: 0.6, life: 1.1, rise: 2.4 });
  }
  if (racer.boost > 0)
    puff(x - Math.cos(van.angle) * 2.6, y + 0.6, z - Math.sin(van.angle) * 2.6, 1, SPARK, {
      speed: 1,
      size: 0.45,
      life: 0.3,
      rise: 0.4,
      grow: 0.2,
    });
  if (van.air || racer.down) return;
  // Marks and smoke where the tyres slide, dust on soft ground.
  const cos = Math.cos(van.angle);
  const sin = Math.sin(van.angle);
  const sliding = Math.abs(side) > 2.6;
  const soft = groundOf(race, at).drag > 0 && Math.abs(pace) > 4;
  if (sliding || soft)
    for (const s of [-0.9, 0.9]) {
      const bx = van.x - cos * 1.3 - sin * s;
      const bz = van.z - sin * 1.3 + cos * s;
      const way = Math.atan2(van.vz, van.vx);
      if (sliding) mark(bx, at.y, bz, way, speedOf(van) * dt + 0.35, Math.atan(at.slope) * Math.cos(way - at.angle));
      if (Math.random() < (soft ? 0.5 : 0.35))
        puff(bx, at.y + 0.2, bz, 1, soft ? DUST : SMOKE, { speed: 0.8, size: 0.42, life: 0.6, vx: van.vx * 0.15, vz: van.vz * 0.15 });
    }
}

function drawGhost(going) {
  const { ghost: lap, way, lapTime } = me();
  const on = going && showGhost && lap && way > 0 && !race.over && lapTime < lap.time;
  ghost_.visible = !!on;
  if (!on) return;
  const p = ghostAt(lap, lapTime + left);
  ghost_.position.set(p.x, p.y, p.z);
  ghost_.rotation.set(0, -p.angle, Math.atan(onRoad(race.road, p.x, p.z, spot(race.road, p.way).piece.n).slope), 'YXZ');
  ghost_.wheels.forEach(w => {
    w.roll.rotation.z -= 0.4;
  });
}

// ---- Shots and traps. Each kind has a shape of its own, not only a colour; whoever sent it lends it theirs.
let armViews = null;
let flashes = [];
function buildArms() {
  const lit = (color, opacity = 0.95) => flatOn(color, opacity, { polygonOffset: false });
  const mesh = (geometry, m, y = 0) => {
    const o = new THREE.Mesh(geometry, m);
    o.position.y = y;
    o.renderOrder = 4;
    return o;
  };
  const group = (...all) => {
    const g = new THREE.Group();
    g.add(...all);
    return g;
  };
  const wave = (r, x) => {
    const o = mesh(new THREE.TorusGeometry(r, 0.14, 6, 24, Math.PI), lit(PALETTE.yellow), 1.1);
    o.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
    o.position.x = x;
    return o;
  };
  const disc = (r, m, y) => mesh(new THREE.CircleGeometry(r, 30).rotateX(-Math.PI / 2), m, y);
  const hoop = (a, b, color, y) => mesh(new THREE.RingGeometry(a, b, 30).rotateX(-Math.PI / 2), flatOn(color, 0.95), y);
  const make = {
    shout: () => group(wave(1.5, 0.5), wave(1.1, -0.1), wave(0.7, -0.7)),
    howl: () =>
      group(
        mesh(new THREE.OctahedronGeometry(0.75), lit(PALETTE.magenta), 1.2),
        ...[1, 2, 3].map(k => {
          const o = mesh(new THREE.OctahedronGeometry(0.5 - k * 0.1), lit(PALETTE.magenta, 0.8 - k * 0.15), 1.2);
          o.position.x = -k * 0.9;
          return o;
        }),
      ),
    spill: () => {
      const g = group(disc(2.5, flatOn('#08080c', 0.88), 0.05), hoop(2.3, 2.55, PALETTE.cyan, 0.06));
      for (let k = 0; k < 4; k++) {
        const o = hoop(0.2, 0.32, PALETTE.cyan, 0.07);
        o.position.x = Math.cos(k * 1.7) * 1.3;
        o.position.z = Math.sin(k * 1.7) * 1.3;
        g.add(o);
      }
      return g;
    },
    stomp: () => {
      const g = group(
        hoop(1.5, 1.75, PALETTE.red, 0.05),
        mesh(SHAPES.box, stone(PALETTE.orange), 0.3),
        mesh(SHAPES.tube, GEAR.steel, 0.68),
        mesh(SHAPES.ball, new THREE.MeshBasicMaterial({ color: PALETTE.red }), 0.75),
      );
      g.children[1].scale.set(1.5, 0.6, 1.1);
      g.children[2].scale.set(0.5, 0.25, 0.5);
      g.children[2].position.x = 0.3;
      g.children[3].scale.setScalar(0.3);
      g.children[3].position.x = -0.45;
      return g;
    },
    hum: () =>
      group(
        ...[-8, -4, 0, 4, 8].map(x => {
          const o = mesh(new THREE.PlaneGeometry(0.7, 9.4).rotateX(-Math.PI / 2), flatOn(PALETTE.green, 0.6), 0.06);
          o.position.x = x;
          return o;
        }),
      ),
  };
  armViews = Object.fromEntries(Object.keys(make).map(k => [k, { make: make[k], pool: [] }]));
}

function clearArms() {
  if (armViews) for (const { pool } of Object.values(armViews)) for (const o of pool) o.visible = false;
  for (const f of flashes) scene.remove(f.o);
  flashes = [];
}

function drawArms(dt) {
  const used = {};
  for (const item of [...race.shots, ...race.traps]) {
    const view = armViews[item.kind];
    const n = (used[item.kind] = (used[item.kind] ?? -1) + 1);
    let mesh = view.pool[n];
    if (!mesh) {
      mesh = view.make();
      scene.add(mesh);
      view.pool.push(mesh);
    }
    const at = onRoad(race.road, item.x, item.z, item.n);
    const a = ARMS[item.kind];
    mesh.visible = true;
    mesh.position.set(item.x, item.y, item.z);
    mesh.rotation.set(0, -(a.pace ? item.angle : at.angle), Math.atan(at.slope), 'YXZ');
    if (item.kind === 'shout') mesh.scale.setScalar(Math.min(1, 0.4 + item.age * 3));
    if (item.kind === 'howl') mesh.children[0].rotation.y += dt * 9;
    if (item.kind === 'hum') {
      const mid = spot(race.road, at.piece.s, 0);
      mesh.position.set(mid.x, mid.y, mid.z);
      mesh.rotation.set(0, -mid.angle, 0);
      if (!calm())
        mesh.children.forEach((c, k) => {
          c.scale.x = 1 + Math.sin(race.time * 14 + k) * 0.5;
        });
    }
    if (item.kind === 'stomp') mesh.children[3].visible = calm() || Math.floor(item.age * 4) % 2 === 0;
  }
  for (const [kind, { pool }] of Object.entries(armViews))
    for (let n = (used[kind] ?? -1) + 1; n < pool.length; n++) pool[n].visible = false;
  flashes = flashes.filter(f => {
    f.t += dt;
    const k = f.t / f.life;
    if (k >= 1) {
      scene.remove(f.o);
      f.o.geometry.dispose();
      return false;
    }
    f.o.material.opacity = 0.6 * (1 - k);
    f.o.scale.setScalar(0.3 + 0.7 * k);
    return true;
  });
}

// Blare is over at once: a fan on the ground shows whom it reached.
function showShot({ kind, x, y, z, angle }) {
  if (kind !== 'blare') return;
  const a = ARMS.blare;
  const o = new THREE.Mesh(
    new THREE.RingGeometry(1.5, a.reach, 24, 1, -a.wide, a.wide * 2).rotateX(-Math.PI / 2),
    flatOn(PALETTE.yellow, 0.6),
  );
  o.position.set(x, y + 0.15, z);
  o.rotation.y = -angle;
  o.renderOrder = 4;
  scene.add(o);
  flashes.push({ o, t: 0, life: 0.35 });
}

// ---- The camera never turns. It looks a little ahead of the van, and stays level while the van is in the air.
function look(seat, dt) {
  const { van, at } = seat.me;
  const title = state === 'title';
  const fresh = !seat.eye;
  const eye = (seat.eye ??= { x: 0, z: 0, y: at.y, far: 0 });
  const ease = (a, b, k) => (fresh || calm() ? b : THREE.MathUtils.damp(a, b, k, dt));
  const lead = title || !running(race) ? 0.35 : 0.62;
  eye.x = ease(eye.x, van.vx * lead, 2.6);
  eye.z = ease(eye.z, van.vz * lead, 2.6);
  eye.y = ease(eye.y, at.y, 3);
  if (calm()) {
    eye.x = van.vx * 0.3;
    eye.z = van.vz * 0.3;
  }
  const v = Math.tan((camera.fov * Math.PI) / 360);
  const h = v * (seat.shape ?? innerWidth / innerHeight);
  const want = Math.max((seats.length > 1 ? 46 : 58) / (2 * h), 33 / (2 * v)) * (title ? 1.25 : 1);
  eye.far = ease(eye.far || want, want, 3);
  const shift = title && innerWidth > 700 ? -13 : 0;
  seat.at = {
    x: van.x + van.vx * left + eye.x + shift * Math.SQRT1_2,
    y: eye.y + 0.5,
    z: van.z + van.vz * left + eye.z - shift * Math.SQRT1_2,
  };
}

function aimAt(seat) {
  const { x, y, z } = seat.at;
  camera.position.set(x, y, z).addScaledVector(VIEW_FROM, seat.at.far ?? seat.eye.far);
  camera.lookAt(x, y, z);
  sun.target.position.set(x - 2, y, z - 2);
  sun.position.set(x - 58, y + 74, z + 16);
}
