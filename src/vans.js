// ---- The vans: a camper that carries a rock band's gear, its ghost, and what it stirs up. ----
const WHEEL = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 18).rotateX(Math.PI / 2);
const HUB = new THREE.CylinderGeometry(0.2, 0.2, 0.32, 8).rotateX(Math.PI / 2);
let GEAR = null;
// A side view, given a width, with rounded edges.
function pressed(points, wide, bevel = 0.12) {
  const s = new THREE.Shape();
  points.forEach(([x, y], k) => s[k ? 'lineTo' : 'moveTo'](x, y));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, {
    depth: wide - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  }).translate(0, 0, -(wide - bevel * 2) / 2);
}

function readyVans() {
  const shiny = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.15, ...more });
  GEAR = {
    cream: shiny(blendOf('#fff4e2', PALETTE.yellow, 0.08)),
    glass: shiny(blendOf(PALETTE.blue, '#0a0c14', 0.72), { roughness: 0.1, metalness: 0.5 }),
    dark: shiny('#1b1c22', { roughness: 0.8 }),
    steel: shiny('#aab0ba', { roughness: 0.3, metalness: 0.6 }),
    lamp: new THREE.MeshBasicMaterial({ color: '#fff3cf' }),
    tail: new THREE.MeshBasicMaterial({ color: blendOf(PALETTE.red, '#ff2020', 0.5) }),
    wood: shiny(blendOf(PALETTE.orange, '#5a2f16', 0.4)),
    neck: shiny('#4a2f20', { roughness: 0.6 }),
  };
}

// Each kind of van has a build of its own, and each part of the band has its instrument on the roof.
const BUILDS = {
  stopgap: {},
  nipper: { l: 0.84, h: 0.9, w: 0.9 },
  longcase: { l: 1.24, h: 0.86, w: 1 },
  stilt: { l: 0.96, h: 0.92, w: 1, lift: 0.62, wheel: 1.45 },
  anvil: { l: 1.06, h: 1.04, w: 1.12, plate: true, wheel: 1.2 },
};

const TOPS = {
  guitar(put, paint) {
    put(SHAPES.ball, paint, -1.02, 2.3, 0.18, 0.95, 0.24, 0.9);
    put(SHAPES.ball, paint, -0.62, 2.3, 0.08, 0.74, 0.24, 0.68);
    put(SHAPES.box, GEAR.neck, -1.8, 2.36, 0.36, 1.5, 0.08, 0.14, -0.2);
    put(SHAPES.box, GEAR.cream, -2.66, 2.38, 0.54, 0.42, 0.1, 0.26, -0.2);
    put(SHAPES.box, GEAR.steel, -0.86, 2.44, 0.14, 0.7, 0.03, 0.12, -0.2);
  },
  bass(put, paint) {
    put(SHAPES.box, paint, -0.8, 2.3, 0, 0.9, 0.24, 1.15);
    put(SHAPES.box, paint, -1.25, 2.3, 0.45, 0.6, 0.24, 0.26);
    put(SHAPES.box, GEAR.neck, -2.2, 2.36, 0, 2.2, 0.1, 0.18);
    put(SHAPES.box, GEAR.cream, -3.4, 2.38, 0, 0.5, 0.12, 0.42);
    for (const x of [-0.6, -0.95]) put(SHAPES.box, GEAR.steel, x, 2.44, 0, 0.1, 0.05, 0.7);
  },
  drums(put, paint) {
    for (const [x, z, d, h] of [
      [-0.75, 0, 1.25, 0.8],
      [-1.75, 0.5, 0.8, 0.55],
      [-1.75, -0.5, 0.8, 0.55],
    ]) {
      put(SHAPES.tube, paint, x, 2.16 + h / 2, z, d, h, d);
      put(SHAPES.tube, GEAR.cream, x, 2.18 + h, z, d * 0.94, 0.06, d * 0.94);
      put(SHAPES.tube, GEAR.steel, x, 2.12 + h, z, d * 1.05, 0.08, d * 1.05);
    }
    put(SHAPES.tube, GEAR.lamp, -1.3, 3.3, 0, 1.1, 0.04, 1.1);
    put(SHAPES.box, GEAR.steel, -1.3, 2.7, 0, 0.06, 1.2, 0.06);
  },
  keys(put, paint) {
    put(SHAPES.box, paint, -1.2, 2.32, 0, 0.95, 0.3, 2.1);
    put(SHAPES.box, GEAR.cream, -1.42, 2.5, 0, 0.5, 0.08, 1.95);
    for (let k = 0; k < 6; k++) put(SHAPES.box, GEAR.dark, -1.34, 2.57, -0.8 + k * 0.32, 0.32, 0.08, 0.12);
    put(SHAPES.box, GEAR.dark, -0.86, 2.54, 0, 0.2, 0.12, 1.9);
  },
};

function vanView(color, kind = 'stopgap', part = 'guitar') {
  const model = new THREE.Group();
  const body = new THREE.Group();
  const shell = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.15 });
  const cone = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.1, roughness: 0.5 });
  const width = 2;
  const { l: stretch = 1, h: tallness = 1, w: WIDE = 1, lift = 0, wheel = 1, plate } = BUILDS[kind];
  const put = (geometry, m, x, y, z, l = 1, h = 1, w = 1, turn = 0, tip = 0) => {
    const o = new THREE.Mesh(geometry, m);
    o.position.set(x, y, z);
    o.scale.set(l, h, w);
    o.rotation.set(0, -turn, tip, 'YXZ');
    o.castShadow = true;
    shell.add(o);
    return o;
  };
  const box = SHAPES.box;
  // Paint below, cream above, and a raised roof.
  put(
    pressed(
      [
        [-2.08, 0.42],
        [-2.1, 1.08],
        [2.02, 1.08],
        [2.12, 0.86],
        [2.1, 0.42],
      ],
      width,
    ),
    paint,
    0,
    0,
    0,
  );
  put(
    pressed(
      [
        [-2.06, 1.12],
        [-1.98, 1.96],
        [0.98, 1.98],
        [1.66, 1.12],
      ],
      width - 0.1,
    ),
    GEAR.cream,
    0,
    0,
    0,
  );
  put(box, GEAR.glass, 1.4, 1.58, 0, 0.1, 0.82, width - 0.42, 0, 0.66);
  for (const s of [-1, 1]) {
    put(box, GEAR.glass, 0.62, 1.55, s * 0.94, 0.86, 0.46, 0.08);
    put(box, GEAR.glass, -0.5, 1.55, s * 0.94, 1, 0.46, 0.08);
    put(box, GEAR.dark, 0.1, 0.92, s * 1.0, 0.04, 0.9, 0.05);
    put(box, GEAR.lamp, 2.18, 0.78, s * 0.68, 0.12, 0.26, 0.34);
    put(box, GEAR.tail, -2.2, 0.86, s * 0.76, 0.1, 0.34, 0.2);
    put(box, GEAR.dark, 1.35, 1.35, s * 1.12, 0.12, 0.26, 0.2);
  }
  put(box, GEAR.glass, -2.1, 1.56, 0, 0.1, 0.5, 1.3);
  put(box, GEAR.steel, 2.3, 0.5, 0, 0.18, 0.24, width * 0.98);
  put(box, GEAR.steel, -2.24, 0.46, 0, 0.18, 0.2, width * 0.95);
  for (const s of [-0.5, 0.5]) put(box, GEAR.steel, 2.34, 0.78, s, 0.1, 0.7, 0.1);
  put(box, GEAR.steel, 2.36, 1.1, 0, 0.1, 0.1, 1.3);
  put(box, GEAR.dark, 0, 0.42, 0, 4, 0.2, width * 0.8);
  if (plate) {
    put(box, GEAR.steel, 2.55, 0.8, 0, 0.2, 1, width * 1.04, 0, -0.18);
    put(box, GEAR.tail, 2.67, 0.8, 0, 0.06, 0.22, width * 0.9, 0, -0.18);
    for (const s of [-1, 1]) put(box, GEAR.steel, 0, 0.75, s * 1.06, 3.6, 0.3, 0.1);
  }
  if (lift) for (const x of [1.32, -1.32]) for (const s of [-0.6, 0.6]) put(box, GEAR.tail, x, 0.1, s, 0.14, 0.9, 0.14);
  // The roof: a rack, two loudspeakers looking ahead, and the instrument on its back.
  for (const s of [-0.8, 0.8]) put(box, GEAR.steel, -0.5, 2.14, s, 2.8, 0.06, 0.06);
  for (const s of [-0.5, 0.5]) put(box, GEAR.dark, 0.35, 2.62, s, 0.8, 0.94, 0.94);
  TOPS[part](put, paint);
  fuse(shell);
  body.add(shell);
  body.scale.set(stretch, tallness, WIDE);
  model.lift = lift;
  model.cones = [-0.5, 0.5].map(s => {
    const c = new THREE.Mesh(SHAPES.tube, cone);
    c.rotation.z = Math.PI / 2;
    c.scale.set(0.74, 0.1, 0.74);
    c.position.set(0.78, 2.62, s);
    body.add(c);
    return c;
  });
  model.wheels = [
    [1.32, -1],
    [1.32, 1],
    [-1.32, -1],
    [-1.32, 1],
  ].map(([x, s]) => {
    const hub = new THREE.Group();
    const roll = new THREE.Group();
    const tyre = new THREE.Mesh(WHEEL, GEAR.dark);
    tyre.castShadow = true;
    const spoke = new THREE.Mesh(box, GEAR.steel);
    spoke.scale.set(0.5, 0.09, 0.34);
    roll.add(tyre, new THREE.Mesh(HUB, GEAR.steel), spoke);
    hub.add(roll);
    hub.position.set(x * stretch, 0.4 * wheel, s * 0.92 * WIDE);
    hub.scale.setScalar(wheel);
    model.add(hub);
    return { hub, roll };
  });
  // Behind anything, the van still shows as a plain shape.
  const seen = new THREE.MeshBasicMaterial({ color: blendOf(color, BG, 0.25), depthFunc: THREE.GreaterDepth, depthWrite: false });
  for (const m of shell.children.slice()) {
    m.renderOrder = 2;
    const o = new THREE.Mesh(m.geometry, seen);
    o.renderOrder = 1;
    shell.add(o);
  }
  model.traverse(o => {
    if (o.isMesh && !o.renderOrder) o.renderOrder = 2;
  });
  model.add(body);
  return Object.assign(model, { body, cone, part, kind, high: 0.4 * wheel, tip: 0, lean: 0, press: 0, pushed: 0 });
}

function ghostView() {
  const model = vanView(FG);
  const clear = new THREE.MeshBasicMaterial({
    color: blendOf(FG, PALETTE.cyan, 0.4),
    transparent: true,
    opacity: DARK ? 0.2 : 0.28,
    depthWrite: false,
  });
  model.traverse(o => {
    if (o.isMesh) {
      if (o.renderOrder === 1) o.visible = false;
      o.material = clear;
      o.castShadow = o.receiveShadow = false;
    }
  });
  return model;
}

// ---- Dust, sparks and marks
const MARKS = 640;
const BITS = 260;
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const TONE = new THREE.Color();
let marks;
let markAt = 0;
let bits_;
let dust = [];
function buildDust() {
  const many = (geometry, m, n) => {
    const o = new THREE.InstancedMesh(geometry, m, n);
    o.frustumCulled = false;
    for (let i = 0; i < n; i++) {
      o.setMatrixAt(i, HIDE);
      o.setColorAt(i, TONE.set('#ffffff'));
    }
    scene.add(o);
    return o;
  };
  marks = many(
    new THREE.PlaneGeometry(1, 0.3).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: css(HUES.dark),
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    MARKS,
  );
  marks.renderOrder = 1;
  bits_ = many(SHAPES.rock, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75 }), BITS);
  bits_.renderOrder = 3;
  buildDust.many = many;
}

function clearDust() {
  dust = [];
  for (let i = 0; i < MARKS; i++) marks.setMatrixAt(i, HIDE);
  marks.instanceMatrix.needsUpdate = true;
}

function mark(x, y, z, way, long, climb) {
  marks.setMatrixAt(markAt, place(x, y + 0.03, z, way, long, 1, 1, climb));
  markAt = (markAt + 1) % MARKS;
  marks.instanceMatrix.needsUpdate = true;
}

function puff(x, y, z, n, color, { speed = 2, life = 0.7, size = 0.5, grow = 1.2, rise = 1, fall = 0, vx = 0, vz = 0 } = {}) {
  for (let k = 0; k < n && dust.length < BITS; k++) {
    const a = Math.random() * 6.28;
    const v = speed * (0.3 + Math.random() * 0.7);
    dust.push({
      x,
      y,
      z,
      vx: vx + Math.cos(a) * v,
      vy: rise * (0.4 + Math.random()),
      vz: vz + Math.sin(a) * v,
      t: 0,
      life: life * (0.6 + Math.random() * 0.8),
      size: size * (0.6 + Math.random() * 0.8),
      grow,
      fall,
      color,
      spin: Math.random() * 6,
    });
  }
}

function blowDust(dt) {
  for (const d of dust) {
    d.t += dt;
    d.vy -= d.fall * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.z += d.vz * dt;
    if (!d.fall) {
      const k = Math.exp(-2.5 * dt);
      d.vx *= k;
      d.vz *= k;
    }
  }
  dust = dust.filter(d => d.t < d.life);
  dust.forEach((d, i) => {
    const k = d.t / d.life;
    const s = d.size * (1 + d.grow * k) * (k > 0.6 ? (1 - k) / 0.4 : 1);
    bits_.setMatrixAt(i, place(d.x, d.y, d.z, d.spin, s));
    bits_.setColorAt(i, d.color);
  });
  bits_.count = dust.length;
  bits_.instanceMatrix.needsUpdate = true;
  bits_.instanceColor.needsUpdate = true;
}
