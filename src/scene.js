// ---- The Drain: the floor of an emptied reservoir, and the road across it. Built anew for each track from its road. ----
const blendOf = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
const css = c => `#${c.getHexString()}`;
const stone = (color, more = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, side: THREE.DoubleSide, ...more });
const { background: BG, foreground: FG } = PALETTE;
const HUES = {
  mud: blendOf(blendOf(BG, PALETTE.orange, DARK ? 0.34 : 0.3), FG, DARK ? 0.1 : 0.12),
  damp: blendOf(blendOf(BG, PALETTE.orange, 0.2), DARK ? '#000000' : FG, DARK ? 0.25 : 0.42),
  chalk: blendOf(blendOf(BG, PALETTE.orange, 0.2), DARK ? FG : '#ffffff', DARK ? 0.42 : 0.55),
  water: blendOf(BG, blendOf(PALETTE.blue, PALETTE.cyan, 0.5), DARK ? 0.5 : 0.6),
  road: DARK ? blendOf(BG, FG, 0.27) : blendOf(BG, FG, 0.62),
  slab: DARK ? blendOf(BG, FG, 0.42) : blendOf(BG, FG, 0.3),
  wall: DARK ? blendOf(BG, FG, 0.34) : blendOf(BG, FG, 0.22),
  line: DARK ? blendOf(FG, '#ffffff', 0.45) : blendOf(BG, '#ffffff', 0.6),
  iron: blendOf(BG, FG, DARK ? 0.62 : 0.5),
  dark: DARK ? blendOf(BG, '#000000', 0.45) : blendOf(FG, '#000000', 0.45),
  moss: blendOf(blendOf(BG, PALETTE.green, 0.5), PALETTE.yellow, 0.2),
};

const painter = (w, h, draw_) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw_(cv.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
};

// Still things are gathered by material into bags, and each bag becomes one mesh.
function bags() {
  const all = new Map();
  const bagOf = m => {
    if (!all.has(m)) all.set(m, { at: [], up: [], uv: [] });
    return all.get(m);
  };
  const point = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const edge1 = new THREE.Vector3();
  const edge2 = new THREE.Vector3();
  return {
    // Four corners in a ring: [x, y, z, u, v].
    quad(m, a, b, c, d) {
      const bag = bagOf(m);
      edge1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      edge2.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
      if (edge1.lengthSq() < 1e-9) edge1.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      edge1.cross(edge2).normalize();
      const over = edge1.y < -0.01;
      if (over) edge1.negate();
      for (const p of over ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) {
        bag.at.push(p[0], p[1], p[2]);
        bag.up.push(edge1.x, edge1.y, edge1.z);
        bag.uv.push(p[3] ?? 0, p[4] ?? 0);
      }
    },
    put(m, geometry, matrix) {
      const bag = bagOf(m);
      const { position, normal, uv } = geometry.attributes;
      const index = geometry.index;
      const n = (index ?? position).count;
      normalMatrix.getNormalMatrix(matrix);
      for (let i = 0; i < n; i++) {
        const k = index ? index.getX(i) : i;
        point.fromBufferAttribute(position, k).applyMatrix4(matrix);
        bag.at.push(point.x, point.y, point.z);
        point.fromBufferAttribute(normal, k).applyMatrix3(normalMatrix).normalize();
        bag.up.push(point.x, point.y, point.z);
        bag.uv.push(uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0);
      }
    },
    pour(into, cast = true) {
      for (const [m, g] of all) {
        const q = new THREE.BufferGeometry();
        q.setAttribute('position', new THREE.Float32BufferAttribute(g.at, 3));
        q.setAttribute('normal', new THREE.Float32BufferAttribute(g.up, 3));
        q.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
        const o = new THREE.Mesh(q, m);
        o.castShadow = cast && !m.userData.flat;
        o.receiveShadow = true;
        into.add(o);
      }
    },
  };
}

const _M = new THREE.Matrix4();
const _Q = new THREE.Quaternion();
const _E = new THREE.Euler();
const _S = new THREE.Vector3();
const _V = new THREE.Vector3();
const place = (x, y, z, turn = 0, sx = 1, sy = sx, sz = sx, tip = 0, roll = 0) =>
  _M.compose(_V.set(x, y, z), _Q.setFromEuler(_E.set(roll, -turn, tip, 'YXZ')), _S.set(sx, sy, sz));
const SHAPES = {
  box: new THREE.BoxGeometry(1, 1, 1),
  tube: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  cone: new THREE.CylinderGeometry(0, 0.5, 1, 10),
  roof: new THREE.CylinderGeometry(0, 0.72, 1, 4).rotateY(Math.PI / 4),
  rock: new THREE.IcosahedronGeometry(0.5, 0),
  ball: new THREE.SphereGeometry(0.5, 12, 8),
  tyre: new THREE.TorusGeometry(0.38, 0.16, 6, 14).rotateX(Math.PI / 2),
};

let place_ = null;
let surfaces = null; // the place as it stands: its group, moving parts and road
function materials(stop = 'drain') {
  const road = painter(256, 256, (ink, w, h) => {
    const roll = dice(4);
    ink.fillStyle = css(HUES.road);
    ink.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ink.globalAlpha = 0.05 + roll() * 0.07;
      ink.fillStyle = roll() < 0.5 ? '#000000' : '#ffffff';
      ink.fillRect(roll() * w, roll() * h, 1 + roll() * 3, 1 + roll() * 3);
    }
    ink.globalAlpha = 0.22;
    ink.fillStyle = '#000000';
    ink.fillRect(0, 0, w, 3);
    ink.fillRect(0, 127, w, 2);
    ink.globalAlpha = 0.09;
    for (const x of [70, 150]) ink.fillRect(x, 0, 36, h);
  });
  // Cracked mud: the borders between the nearest of scattered points.
  const mud = painter(384, 384, (ink, w) => {
    const roll = dice(9);
    const n = 9;
    const cell = w / n;
    const points = Array.from({ length: n * n }, () => [roll(), roll(), roll()]);
    const data = ink.createImageData(w, w);
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        let nearest = 1e9;
        let second = 1e9;
        let tone_ = 0;
        const cx = Math.floor(x / cell);
        const cy = Math.floor(y / cell);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const p = points[((cy + j + n) % n) * n + ((cx + i + n) % n)];
            const d = Math.hypot((cx + i + p[0]) * cell - x, (cy + j + p[1]) * cell - y);
            if (d < nearest) {
              second = nearest;
              nearest = d;
              tone_ = p[2];
            } else if (d < second) second = d;
          }
        const edge = Math.min(1, (second - nearest) / 3.4);
        const v = 255 * (0.78 + 0.13 * edge + 0.09 * tone_ * edge);
        data.data.set([v, v, v, 255], (y * w + x) * 4);
      }
    ink.putImageData(data, 0, 0);
  });
  const flat = (color, more) => {
    const m = stone(color, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...more });
    m.userData.flat = true;
    return m;
  };
  // Ground without cracks, and belts with arrows the way they run (up in the picture is ahead).
  const sand = painter(256, 256, (ink, w, h) => {
    const roll = dice(21);
    ink.fillStyle = '#ffffff';
    ink.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ink.globalAlpha = 0.04 + roll() * 0.09;
      ink.fillStyle = '#000000';
      ink.fillRect(roll() * w, roll() * h, 1 + roll() * 4, 1 + roll() * 3);
    }
  });
  const arrows = (color, back) =>
    painter(256, 128, (ink, w, h) => {
      if (back) {
        ink.translate(0, h);
        ink.scale(1, -1);
      }
      ink.fillStyle = css(HUES.dark);
      ink.fillRect(0, 0, w, h);
      ink.fillStyle = color;
      for (let x = 0; x < w; x += 64)
        for (let y = 0; y < h; y += 64) {
          ink.beginPath();
          ink.moveTo(x + 8, y + 44);
          ink.lineTo(x + 32, y + 14);
          ink.lineTo(x + 56, y + 44);
          ink.lineTo(x + 56, y + 56);
          ink.lineTo(x + 32, y + 28);
          ink.lineTo(x + 8, y + 56);
          ink.fill();
        }
    });
  const swirl = painter(512, 128, (ink, w, h) => {
    const roll = dice(5);
    ink.fillStyle = css(HUES.water);
    ink.fillRect(0, 0, w, h);
    ink.strokeStyle = css(blendOf(HUES.water, '#ffffff', 0.6));
    for (let i = 0; i < 46; i++) {
      const x = roll() * w;
      const y = roll() * h;
      const long = 40 + roll() * 120;
      ink.globalAlpha = 0.12 + roll() * 0.4;
      ink.lineWidth = 1 + roll() * 2.5;
      for (const o of [0, -w]) {
        ink.beginPath();
        ink.moveTo(x + o, y);
        ink.quadraticCurveTo(x + o + long / 2, y + 4, x + o + long, y + 14);
        ink.stroke();
      }
    }
  });
  surfaces = {
    deck: stone('#ffffff', { map: road }),
    side: stone(HUES.slab),
    pier: stone(blendOf(HUES.slab, HUES.dark, 0.25)),
    line: flat(HUES.line),
    kerb: flat(PALETTE.red),
    arrow: flat(PALETTE.yellow),
    rail: stone(HUES.iron, { roughness: 0.4, metalness: 0.35 }),
    band: stone(PALETTE.accent, { roughness: 0.5 }),
    soft: flat(HUES.damp, { map: stop === 'drain' ? mud : sand }),
    slick: flat(HUES.dark, { roughness: 0.1, metalness: 0.5 }),
    mud:
      stop === 'drain'
        ? tideLines(stone('#ffffff', { map: mud, vertexColors: true, side: THREE.FrontSide }))
        : stone('#ffffff', { map: stop === 'pans' ? mud : sand, vertexColors: true, side: THREE.FrontSide }),
    wall: stone(HUES.wall),
    dark: stone(HUES.dark),
    wood: stone(blendOf(blendOf(BG, PALETTE.orange, 0.42), HUES.dark, 0.3)),
    rock: stone(blendOf(HUES.mud, FG, 0.25), { flatShading: true }),
    red: stone(PALETTE.red),
    blue: stone(PALETTE.blue),
    pale: stone(HUES.line),
    yellow: stone(PALETTE.yellow),
    moss: stone(HUES.moss),
    roof: stone(blendOf(PALETTE.red, HUES.dark, 0.45)),
    water: new THREE.MeshStandardMaterial({ color: HUES.water, roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.86 }),
    swirl: new THREE.MeshStandardMaterial({ map: swirl, roughness: 0.25, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({
      map: painter(128, 128, (ink, w) => {
        const f = ink.createRadialGradient(64, 64, 4, 64, 64, 64);
        f.addColorStop(0, '#6b5838');
        f.addColorStop(0.5, '#2c2417');
        f.addColorStop(1, '#000000');
        ink.fillStyle = f;
        ink.fillRect(0, 0, w, w);
      }),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    lamp: new THREE.MeshBasicMaterial({ color: DARK ? '#ffe7b8' : blendOf(PALETTE.yellow, '#ffffff', 0.4) }),
    hole: new THREE.MeshBasicMaterial({ color: blendOf(HUES.dark, '#000000', 0.5), side: THREE.DoubleSide }),
  };
  Object.assign(surfaces, {
    gone: flat(HUES.dark.clone().lerp(new THREE.Color('#000000'), 0.6)),
    crust: flat(blendOf(HUES.line, HUES.mud, 0.35), { map: mud }),
    beltOn: flat('#ffffff', { map: arrows(PALETTE.green) }),
    beltBack: flat('#ffffff', { map: arrows(PALETTE.red, true) }),
    wet: flat(blendOf(HUES.road, PALETTE.blue, 0.55), { roughness: 0.08, metalness: 0.45 }),
    gold: stone(blendOf(PALETTE.yellow, '#ffd860', 0.5), { roughness: 0.3, metalness: 0.4 }),
    glassy: new THREE.MeshStandardMaterial({
      color: blendOf(PALETTE.cyan, '#ffffff', 0.45),
      transparent: true,
      opacity: 0.45,
      roughness: 0.08,
      metalness: 0.2,
    }),
    breeze: new THREE.MeshBasicMaterial({ color: HUES.line, transparent: true, opacity: 0.6, depthWrite: false }),
    shade: new THREE.MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
    salt: stone(blendOf(HUES.line, '#ffffff', 0.5)),
    straw: stone(blendOf(PALETTE.yellow, HUES.mud, 0.35)),
    leaf: stone(blendOf(PALETTE.green, HUES.moss, 0.3)),
    damp: stone(HUES.damp),
    brine: new THREE.MeshStandardMaterial({ color: blendOf(BG, PALETTE.cyan, 0.5), roughness: 0.15, metalness: 0.2 }),
    rose: new THREE.MeshStandardMaterial({
      color: blendOf(blendOf(BG, PALETTE.red, 0.5), PALETTE.orange, 0.4),
      roughness: 0.15,
      metalness: 0.2,
    }),
    alarm: new THREE.MeshBasicMaterial({ color: blendOf(PALETTE.red, '#ff2020', 0.4) }),
    warm: new THREE.MeshStandardMaterial({
      color: blendOf(PALETTE.yellow, '#ffffff', 0.35),
      emissive: blendOf(PALETTE.yellow, PALETTE.orange, 0.3),
      emissiveIntensity: DARK ? 0.55 : 0.08,
      transparent: true,
      opacity: DARK ? 0.3 : 0.34,
      roughness: 0.1,
      depthWrite: false,
    }),
  });
  surfaces.shade.userData.flat = true;
}

// Bands by height: a pale line where each water level stood, and dark, damp mud down by what is left of it.
function tideLines(m) {
  const at = c => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHigh;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHigh = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float level = (vHigh + 0.75) / ${LEDGE.toFixed(2)}, part = fract(level), up = smoothstep(0.3, 0.42, level);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${at(HUES.chalk)}, up * 0.62 * (smoothstep(0.22, 0.27, part) - smoothstep(0.5, 0.55, part)));
      diffuseColor.rgb = mix(diffuseColor.rgb, ${at(HUES.damp)}, up * 0.5 * smoothstep(0.62, 0.68, part));
      diffuseColor.rgb = mix(diffuseColor.rgb, ${at(HUES.chalk)}, 0.5 * (smoothstep(-0.93, -0.9, vHigh) - smoothstep(-0.88, -0.85, vHigh)));
      diffuseColor.rgb = mix(diffuseColor.rgb, ${at(HUES.damp)}, 0.85 * (1.0 - smoothstep(-1.0, -0.93, vHigh)));`,
    );
  };
  return m;
}

const DIM = 0.32; // a bridge while the van is below it

function buildPlace(track, road) {
  if (place_) {
    scene.remove(place_.g);
    place_.g.traverse(o => {
      if (o.isMesh && !o.userData.shared) o.geometry.dispose();
    });
  }
  const stop = stopOf(track.id).id;
  dressFor(stop);
  const group = new THREE.Group();
  const still = bags();
  const roll = dice(road.pieces.length * 7 + 3);
  const box = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
  const samples = [];
  for (let s = 0; s < road.length; s += 3) {
    const p = spot(road, s);
    samples.push(p);
    box.x0 = Math.min(box.x0, p.x);
    box.x1 = Math.max(box.x1, p.x);
    box.z0 = Math.min(box.z0, p.z);
    box.z1 = Math.max(box.z1, p.z);
  }
  const off = (x, z) => samples.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.z - z)), 1e9);
  // The widest open places inside the track: the first is for the landmark, the others for water and wrecks.
  const open = [];
  for (let k = 0; k < 4; k++) {
    let best = null;
    for (let x = box.x0; x <= box.x1; x += 3)
      for (let z = box.z0; z <= box.z1; z += 3) {
        const d = open.reduce((m, o) => Math.min(m, Math.hypot(o.x - x, o.z - z) - o.r * 0.9), off(x, z) - HALF - 1.5);
        if (!best || d > best.r) best = { x, z, r: d };
      }
    open.push(best);
  }
  place_ = { stop, g: group, road, box, still, off, open, over: null, towers: [], spin: [], roll, bridges: new Set() };
  // A piece that hides another part of the road from the camera, from above or from in front, goes into bags of its own,
  // which can turn to glass. The camera looks from the south-east and rises 1.19 metres for each step of one east and one south.
  place_.under = new Set();
  for (const piece of road.pieces)
    for (const [a, across] of [
      [0.1, 0],
      [0.5, -2.5],
      [0.5, 2.5],
      [0.9, 0],
    ]) {
      const eye_ = spot(road, piece.s + piece.long * a, across);
      for (let t = 0; t < 8; t++)
        for (const front of road.pieces)
          if ((front.level || front.up) && Math.abs(front.n - piece.n) > 2) {
            const at = onRoad(road, eye_.x + t, eye_.z + t, front.n);
            if (at.piece === front && at.past < 0.5 && at.y + 1 > eye_.y + 0.4 + t * 1.19) {
              place_.bridges.add(front.n);
              place_.under.add(piece.n);
            }
          }
    }
  const glass = new Map();
  const over = bags();
  const thin = m => {
    if (!glass.has(m)) {
      const c = m.clone();
      c.userData = m.userData;
      glass.set(m, c);
    }
    return glass.get(m);
  };
  for (const piece of road.pieces) {
    const up = place_.bridges.has(piece.n);
    layPiece(road, piece, up ? { quad: (m, ...a) => over.quad(thin(m), ...a), put: (m, ...a) => over.put(thin(m), ...a) } : still, up);
  }
  place_.glass = [...glass.values()];
  layStart(road, still);
  layMarks(road, still);
  layThings(road);
  if (stop === 'drain') {
    DRAINS[track.id]();
    layLand();
    layProps();
    layDam();
  } else {
    layTowers();
    for (const { t } of place_.towers) settleAt(t.position.x, t.position.z, 3);
    SCENES[stop]();
    layLand();
  }
  layLamps();
  still.pour(group);
  over.pour(group);
  scene.add(group);
}

// A strip along the road between two lines, each [across, up].
function band(road, bag, m, s0, s1, a, b, step = 1.2, wave = null) {
  const n = Math.max(1, Math.ceil((s1 - s0) / step));
  const point = (s, [across, up], i) => {
    const p = spot(road, s, across + (wave ? wave(i, across) : 0));
    return [p.x, p.y + up, p.z, (across + HALF) / (2 * HALF), s / TILE];
  };
  let l = point(s0, a, 0);
  let r = point(s0, b, 0);
  for (let i = 1; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    const l2 = point(s, a, i);
    const r2 = point(s, b, i);
    bag.quad(m, l, r, r2, l2);
    l = l2;
    r = r2;
  }
}

function layPiece(road, piece, bag, high) {
  if (piece.kind === 'j') return;
  const s0 = piece.s;
  const s1 = piece.s + piece.long - 1e-4;
  const w = piece.half + 0.6;
  const thick = high || piece.level || piece.up ? 0.9 : 1.2;
  band(road, bag, surfaces.deck, s0, s1, [-w, 0], [w, 0]);
  for (const side of [-1, 1]) {
    const e = side * w;
    const h = side * piece.half;
    band(road, bag, surfaces.side, s0, s1, [e, 0], [e, -thick]);
    if (piece.open) continue; // nothing holds a van here
    // The rail: two boards on posts, the upper one in the colour of the place.
    band(road, bag, surfaces.rail, s0, s1, [h + side * 0.2, 0.42], [h + side * 0.2, 0.72]);
    band(road, bag, surfaces.band, s0, s1, [h + side * 0.2, 0.8], [h + side * 0.2, 1.08]);
    band(road, bag, surfaces.band, s0, s1, [h + side * 0.12, 1.08], [h + side * 0.34, 1.08]);
    for (let s = s0 + 1.5; s < s1; s += 3) {
      const q = spot(road, s, h + side * 0.32);
      bag.put(surfaces.rail, SHAPES.box, place(q.x, q.y + 0.5, q.z, q.angle, 0.16, 1.1, 0.16));
    }
    if (piece.turn) {
      let k = 0;
      for (let s = s0; s < s1 - 0.1; s += piece.long / Math.round(piece.long / 1.4))
        band(
          road,
          bag,
          k++ % 2 ? surfaces.line : surfaces.kerb,
          s,
          Math.min(s1, s + piece.long / Math.round(piece.long / 1.4)),
          [h - side * 0.75, 0.02],
          [h, 0.02],
          0.5,
        );
    } else band(road, bag, surfaces.line, s0, s1, [h - side * 0.5, 0.02], [h - side * 0.3, 0.02]);
  }
  if (!piece.turn && !piece.up) band(road, bag, surfaces.line, s0 + 4, s0 + 8, [-0.12, 0.02], [0.12, 0.02]);
  if (piece.up > 0)
    for (let k = 0; k < 4; k++)
      band(road, bag, surfaces.line, s0 + 1 + k * 3, s0 + 1.7 + k * 3, [-piece.half + 1, 0.02], [piece.half - 1, 0.02]);
  if (piece.up < 0) for (const x of [-2.6, 2.6]) band(road, bag, surfaces.arrow, s0 + 2, s1 - 2, [x - 0.2, 0.02], [x + 0.2, 0.02]);
  if (piece.kind === 'b')
    for (const at of [2, 9]) band(road, bag, surfaces.arrow, s0 + at, s0 + at + 0.8, [-piece.half + 0.8, 0.02], [piece.half - 0.8, 0.02]);
  // Piers carry whatever stands high, but never in the way of the road below.
  if (piece.level || piece.up)
    for (const side of [-1, 1]) {
      const q = spot(road, piece.s + piece.long / 2, side * (piece.half - 0.6));
      if (
        q.y < 1.2 ||
        road.pieces.some(o => Math.abs(o.n - piece.n) > 1 && o.level < piece.level && cellsOf(o).some(c => cellsOf(piece).includes(c)))
      )
        continue;
      bag.put(surfaces.pier, SHAPES.box, place(q.x, (q.y - 0.9) / 2 - 0.6, q.z, q.angle, 1.5, q.y + 0.5, 1.1));
    }
}

// The start: a chequered line, places on the grid, and a gantry with the lights.
function layStart(road, bag) {
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < 10; k++)
      if ((r + k) % 2) band(road, bag, surfaces.line, r, r + 1, [k - 5, 0.025], [k - 4, 0.025]);
      else band(road, bag, surfaces.dark, r, r + 1, [k - 5, 0.022], [k - 4, 0.022]);
  for (let k = 0; k < 2; k++)
    for (const x of [-2.4, 2.4]) {
      const s = road.length - 5 - k * 7;
      band(road, bag, surfaces.line, s, s + 0.25, [x - 1.5, 0.02], [x + 1.5, 0.02]);
      for (const e of [-1.5, 1.35]) band(road, bag, surfaces.line, s - 1.5, s, [x + e, 0.02], [x + e + 0.15, 0.02]);
    }
  for (const x of [-6.3, 6.3]) {
    const p = spot(road, 1, x);
    bag.put(surfaces.rail, SHAPES.box, place(p.x, p.y + 3.2, p.z, p.angle, 0.5, 7.4, 0.5));
  }
  const p = spot(road, 1, 0);
  bag.put(surfaces.dark, SHAPES.box, place(p.x, p.y + 6.6, p.z, p.angle, 0.7, 1.5, 13.4));
  for (let k = 0; k < 12; k++) {
    const q = spot(road, 1.4, k - 5.5);
    bag.put(k % 2 ? surfaces.line : surfaces.band, SHAPES.box, place(q.x, p.y + 6.6, q.z, p.angle, 0.1, 1.1, 0.85));
  }
}

// Before each bend, chevrons point the way: three for a tight one, one for a wide one.
function layMarks(road, bag) {
  for (const piece of road.pieces)
    if (piece.turn) {
      const tight = piece.radius < TILE;
      const tips = tight ? [-1.4, 0.6, 2.6] : [0.9];
      for (const back of tight ? [9] : [7])
        for (const tip of tips)
          for (const way of [-1, 1]) {
            const c = (a, across) => {
              const q = spot(road, piece.s - back + a, across * piece.turn);
              return [q.x, q.y + 0.025, q.z];
            };
            bag.quad(surfaces.arrow, c(0, tip), c(0, tip - 0.95), c(way * 1.7, tip - 2.4), c(way * 1.7, tip - 1.45));
          }
      // And a board behind the outer rail, with arrows for those who look at it.
      if (tight)
        for (const k of [0.25, 0.75]) {
          const q = spot(road, piece.s + piece.long * k, -piece.turn * (piece.half + 1.6));
          const turn = q.angle;
          bag.put(surfaces.yellow, SHAPES.box, place(q.x, q.y + 1.5, q.z, turn, 3, 1.1, 0.16));
          for (const o of [-0.8, 0, 0.8])
            bag.put(surfaces.dark, SHAPES.box, place(q.x + Math.cos(turn) * o, q.y + 1.5, q.z + Math.sin(turn) * o, turn, 0.3, 0.75, 0.22));
          for (const o of [-1.2, 1.2])
            bag.put(surfaces.rail, SHAPES.box, place(q.x + Math.cos(turn) * o, q.y + 0.2, q.z + Math.sin(turn) * o, turn, 0.14, 2.2, 0.14));
        }
    }
}

// ---- Landmarks
const POOL = -1.05;
function pool(x, z, r) {
  place_.pools ??= [];
  place_.pools.push({ x, z, r });
}

// Plughole: the bellmouth that once kept the reservoir from overflowing, and still swallows what trickles in.
function drain() {
  const { g: group, open, box } = place_;
  const { x, z } = (place_.eye = { x: (box.x0 + box.x1) / 2, z: (box.z0 + box.z1) / 2 });
  const R = 11.5;
  open[0] = { x, z, r: 20 };
  place_.hole = { x, z, r: R - 0.6 };
  const add = (geometry, material, y = 0) => {
    const o = new THREE.Mesh(geometry, material);
    o.position.set(x, y, z);
    o.receiveShadow = true;
    group.add(o);
    return o;
  };
  const lathe = (list, m) =>
    add(
      new THREE.LatheGeometry(
        list.map(([r, y]) => new THREE.Vector2(r, y)),
        56,
      ),
      m,
    );
  lathe(
    [
      [R + 1.2, -2.4],
      [R + 1.1, -0.2],
      [R + 0.6, 0.15],
      [R - 0.2, 0.1],
      [R - 0.9, -0.5],
    ],
    surfaces.side,
  ).castShadow = true;
  lathe(
    [
      [R - 0.9, -0.5],
      [R - 3, -3],
      [R - 4.6, -7],
      [R - 5.2, -14],
    ],
    stone(blendOf(HUES.slab, '#000000', 0.45)),
  );
  add(new THREE.CircleGeometry(R - 3.4, 40).rotateX(-Math.PI / 2), surfaces.hole, -4.2);
  const fall = lathe(
    [
      [R + 0.2, 0.22],
      [R - 0.9, -0.36],
      [R - 2.95, -2.9],
      [R - 3.4, -4.1],
    ],
    surfaces.swirl.clone(),
  );
  fall.material.map = surfaces.swirl.map.clone();
  fall.material.map.repeat.set(5, 1);
  fall.material.transparent = true;
  fall.material.opacity = 0.62;
  fall.material.color.set(DARK ? '#7d8798' : '#a9b0bb');
  const ring = new THREE.RingGeometry(R + 0.9, R + 8.5, 72, 3).rotateX(-Math.PI / 2);
  const at_ = ring.attributes.position;
  const uv = ring.attributes.uv;
  for (let i = 0; i < at_.count; i++)
    uv.setXY(i, (Math.atan2(at_.getZ(i), at_.getX(i)) / (Math.PI * 2)) * 4, (Math.hypot(at_.getX(i), at_.getZ(i)) - R) / 9);
  // The seam, where the angle jumps, is hidden by splitting the ring in two halves that each count on.
  for (let i = 0; i < ring.index.count; i += 3) {
    const c = [0, 1, 2].map(k => ring.index.getX(i + k));
    const u = c.map(k => uv.getX(k));
    if (Math.max(...u) - Math.min(...u) > 2)
      c.forEach((k, j) => {
        if (u[j] < 0) uv.setX(k, u[j] + 4);
      });
  }
  const water = add(ring, surfaces.swirl.clone(), POOL + 0.25);
  water.material.map = surfaces.swirl.map.clone();
  place_.spin.push(dt => {
    water.material.map.offset.x += dt * 0.09;
    fall.material.map.offset.x += dt * 0.12;
    fall.material.map.offset.y += dt * 0.55;
  });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    place_.still.put(surfaces.side, SHAPES.box, place(x + Math.cos(a) * (R + 0.4), 0.5, z + Math.sin(a) * (R + 0.4), a, 2.2, 1.5, 0.45));
  }
  // A gangway runs out to it from the south.
  place_.still.put(surfaces.wood, SHAPES.box, place(x, 0.7, z + R + 5, 0, 1.6, 0.16, 9));
  for (const e of [-0.75, 0.75]) {
    place_.still.put(surfaces.rail, SHAPES.box, place(x + e, 1.6, z + R + 5, 0, 0.08, 0.08, 9));
    for (let k = 0; k < 4; k++) place_.still.put(surfaces.rail, SHAPES.box, place(x + e, 0.3, z + R + 1.4 + k * 2.6, 0, 0.12, 2.7, 0.12));
  }
}

// Spillway: the stair of concrete that the water came down when there was too much of it.
function stair() {
  const {
    open: [a, b, ...more],
    still,
  } = place_;
  const { x, z } = (place_.eye = a);
  const w = Math.min(9, a.r * 1.1);
  (place_.houses ??= []).push([x, z]);
  for (let n = 0; n < 7; n++) {
    still.put(
      n % 2 ? surfaces.wall : surfaces.side,
      SHAPES.box,
      place(x, 3.4 - n * 0.55, z - w * 0.5 + n * w * 0.17, 0, w, 7.4 - n * 1.1, w * 0.18),
    );
    still.put(surfaces.water, SHAPES.box, place(x, 7.2 - n * 1.1, z - w * 0.5 + n * w * 0.17, 0, w * 0.4, 0.08, w * 0.19));
  }
  for (const e of [-1, 1]) still.put(surfaces.wall, SHAPES.box, place(x + e * w * 0.54, 3.2, z, 0, 0.6, 7.8, w * 1.25));
  pool(x, z + w * 0.9, 4);
  pool(b.x, b.z, b.r + 2);
  boat(b.x, b.z, 1.1, surfaces.red, -0.2);
  for (const o of more)
    if (o.r > 6) {
      house(o.x, o.z, 0.4, 5, 4);
      place_.houses.push([o.x, o.z]);
    }
}

// Tidemark: a ship that was left on a hill when the water went.
function ship() {
  const {
    open: [a, b, ...more],
    still,
  } = place_;
  const { x, z } = (place_.eye = a);
  const k = Math.min(2.6, a.r / 4.4);
  (place_.houses ??= []).push([x, z], [x + 4, z], [x - 4, z]);
  const p = (m, g, dx, y, dz, ...rest) =>
    still.put(m, g, place(x + Math.cos(0.5) * dx - Math.sin(0.5) * dz, y, z + Math.sin(0.5) * dx + Math.cos(0.5) * dz, 0.5, ...rest));
  p(surfaces.red, HULL, 0, k * 0.7, 0, k, k * 1.3, k * 1.3, 0, 0.12);
  p(surfaces.pale, HULL, 0, k * 1.35, 0, k * 1.05, k * 0.3, k * 1.36, 0, 0.12);
  p(surfaces.pale, SHAPES.box, -k, k * 2, 0, k * 1.7, k * 1.3, k * 1.5, 0, 0.12);
  p(surfaces.dark, SHAPES.box, -k, k * 2.2, 0, k * 1.75, k * 0.4, k * 1.55, 0, 0.12);
  p(surfaces.yellow, SHAPES.tube, -k * 1.3, k * 3.2, 0, k * 0.6, k * 1.4, k * 0.6, 0, 0.12);
  p(surfaces.rail, SHAPES.box, k * 1.1, k * 2.4, 0, 0.18, k * 2.6, 0.18, 0, 0.12);
  for (const e of [-1, 1]) p(surfaces.wood, SHAPES.box, 0, k * 0.4, e * k * 1.2, 0.4, k * 1.6, 0.4, 0, e * 0.5);
  pool(b.x, b.z, b.r + 2);
  for (const [n, o] of more.entries()) if (o.r > 6) boat(o.x, o.z, n + 0.6, surfaces.blue, 0.3);
}

// Low Water: the village that was drowned when the dam was built, dry again.
function village() {
  const { open, still, roll } = place_;
  const [a, b] = open;
  const { x, z } = (place_.eye = a);
  const k = Math.min(1, a.r / 11);
  still.put(surfaces.wall, SHAPES.box, place(x, 4, z, 0.1, 5 * k, 10, 5 * k));
  still.put(surfaces.roof, SHAPES.roof, place(x, 11.6, z, 0.1, 6 * k, 5.4, 6 * k));
  still.put(surfaces.dark, SHAPES.box, place(x, 6.6, z, 0.1, 5.1 * k, 2, 1.2));
  still.put(surfaces.dark, SHAPES.box, place(x, 6.6, z, 0.1, 1.2, 2, 5.1 * k));
  still.put(surfaces.pale, SHAPES.box, place(x, 2.1, z, 0.1, 5.12 * k, 0.5, 5.12 * k));
  still.put(surfaces.moss, SHAPES.box, place(x, 0.4, z, 0.1, 5.16 * k, 1.6, 5.16 * k));
  still.put(surfaces.rail, SHAPES.box, place(x, 15, z, 0.1, 0.16, 2, 0.16));
  still.put(surfaces.rail, SHAPES.box, place(x, 15.2, z, 0.1, 1, 0.16, 0.16));
  for (let n = 0, tries = 0; n < 4 && tries < 60; tries++) {
    const t = roll() * 6.28;
    const d = 6 + roll() * 9;
    const hx = x + Math.cos(t) * d;
    const hz = z + Math.sin(t) * d;
    if (place_.off(hx, hz) < 10 || place_.houses?.some(h => Math.hypot(h[0] - hx, h[1] - hz) < 7.5)) continue;
    (place_.houses ??= []).push([hx, hz]);
    n++;
    house(hx, hz, roll() * 0.6, 4 + roll() * 1.5, 3.4 + roll());
  }
  // Each loop of the road has something of its own in it.
  open.slice(2).forEach((o, n) => {
    if (o.r < 6) return;
    house(o.x - 2, o.z - 2.5, 0.1 + n * 0.5, 5.5, 4.2);
    boat(o.x + 3, o.z + 3.4, 2.4 - n, n ? surfaces.yellow : surfaces.red, n ? -0.28 : 0.3);
    (place_.houses ??= []).push([o.x - 2, o.z - 2.5], [o.x + 3, o.z + 3.4]);
  });
  pool(b.x, b.z, b.r + 3);
  boat(b.x + 1, b.z + 1, 0.7, surfaces.blue, 0.24);
}

function house(x, z, turn, l, w) {
  const { still, roll } = place_;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const wall = (f, s, a, b, h) =>
    still.put(surfaces.wall, SHAPES.box, place(x + cos * f - sin * s, h / 2 - 0.7, z + sin * f + cos * s, turn, a, h, b));
  wall(-l / 2, 0, 0.4, w, 2.6 + roll());
  wall(l / 2, 0, 0.4, w, 3.6 + roll());
  wall(0, -w / 2, l, 0.4, 2.4 + roll());
  wall(-l * 0.3, w / 2, l * 0.4, 0.4, 1.7 + roll());
  wall(l * 0.34, w / 2, l * 0.32, 0.4, 2.2);
  still.put(surfaces.dark, SHAPES.box, place(x, -0.5, z, turn, l, 0.2, w));
  still.put(surfaces.wood, SHAPES.box, place(x, 2.1, z, turn, l, 0.18, 0.2, 0.12));
}

const HULL = (() => {
  const s = new THREE.Shape();
  s.moveTo(-2.6, -0.9);
  s.lineTo(1, -1);
  s.quadraticCurveTo(2.4, -0.7, 3.1, 0);
  s.quadraticCurveTo(2.4, 0.7, 1, 1);
  s.lineTo(-2.6, 0.9);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.5, 0);
})();
function boat(x, z, turn, m, lean) {
  const { still } = place_;
  const y = -0.35;
  still.put(m, HULL, place(x, y, z, turn, 1, 1, 1, 0.05, lean));
  still.put(surfaces.pale, HULL, place(x, y + 0.42, z, turn, 1.05, 0.22, 1.05, 0.05, lean));
  still.put(
    surfaces.pale,
    SHAPES.box,
    place(x - Math.cos(turn) * 0.6, y + 1.05, z - Math.sin(turn) * 0.6, turn, 1.7, 1.2, 1.2, 0.05, lean),
  );
  still.put(
    surfaces.dark,
    SHAPES.box,
    place(x - Math.cos(turn) * 0.6, y + 1.25, z - Math.sin(turn) * 0.6, turn, 1.75, 0.45, 1.25, 0.05, lean),
  );
  still.put(surfaces.wood, SHAPES.box, place(x + Math.cos(turn) * 0.7, y + 2, z + Math.sin(turn) * 0.7, turn, 0.12, 3.4, 0.12, 0.05, lean));
}

const DRAINS = { plughole: drain, spillway: stair, tidemark: ship, low_water: village };
// ---- The land: flat by the road, hollow where water still stands, and climbing in steps to the west, with a pale line at each old water level.
const wobble = (x, z) => Math.sin(x * 0.13 + 1) * Math.cos(z * 0.17) + Math.sin(x * 0.05 - z * 0.08) + 0.4 * Math.sin(x * 0.4 + z * 0.33);
const PAST = 74;
const LEDGE = 1.7;
function landAt(x, z) {
  if (place_.stop !== 'drain') {
    const { box, off } = place_;
    const d = off(x, z);
    return LANDS[place_.stop](x, z, d, Math.max(box.x0 - x, box.z0 - z)) - 0.75;
  }
  const { box, pools = [], hole, off } = place_;
  const d = off(x, z);
  let y = -0.75 + wobble(x, z) * 0.16 * Math.min(1, Math.max(0, d - 6) / 6);
  for (const p of pools) {
    const k = Math.max(0, 1 - Math.hypot(x - p.x, z - p.z) / (p.r + wobble(x * 2, z * 2)));
    y -= Math.min(1, k * 2.2) * 1.5 * Math.min(1, Math.max(0, d - 6.5) / 3);
  }
  if (hole) {
    const r = Math.hypot(x - hole.x, z - hole.z);
    if (r < hole.r + 0.8) y = -13;
    else if (r < hole.r + 9) y = Math.min(y, -1.8 + Math.max(0, r - hole.r - 6) * 0.35);
  }
  const up = Math.max(0, box.x0 - 15 + wobble(z, x) * 2 - x);
  const k = up / 6;
  const whole = Math.floor(k);
  const part = Math.min(1, (k - whole) * 2.2);
  return y + Math.min(9, whole + part * part * (3 - 2 * part)) * LEDGE;
}

function layLand() {
  const { g: group, box, pools = [], open } = place_;
  if (place_.hole) {
    pool(open[1].x, open[1].z, open[1].r + 2.5);
  }
  if (place_.stop === 'drain') {
    pool(box.x1 + 24, box.z1 + 6, 17);
    pool(box.x0 + 16, box.z1 + 25, 14);
  }
  const w = box.x1 - box.x0 + PAST * 2;
  const h = box.z1 - box.z0 + PAST * 2;
  const nx = Math.round(w / 1.8);
  const nz = Math.round(h / 1.8);
  const plane = new THREE.PlaneGeometry(w, h, nx, nz).rotateX(-Math.PI / 2).translate((box.x0 + box.x1) / 2, 0, (box.z0 + box.z1) / 2);
  const points = plane.attributes.position;
  const color = new Float32Array(points.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const z = points.getZ(i);
    const y = landAt(x, z);
    points.setY(i, y);
    plane.attributes.uv.setXY(i, x / 13, z / 13);
    const level = (y + 0.75) / LEDGE;
    c.copy(HUES.mud);
    if (place_.stop === 'drain' && level > 6) c.lerp(HUES.moss, Math.min(0.8, (level - 6) * 0.5));
    c.offsetHSL(0, 0, wobble(x * 0.7, z * 0.7) * 0.012);
    color.set([c.r, c.g, c.b], i * 3);
  }
  plane.setAttribute('color', new THREE.BufferAttribute(color, 3));
  plane.computeVertexNormals();
  const land = new THREE.Mesh(plane, surfaces.mud);
  land.receiveShadow = true;
  group.add(land);
  for (const o of place_.pools ?? pools) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(o.r + 1.5, 36).rotateX(-Math.PI / 2), surfaces.water);
    m.position.set(o.x, POOL, o.z);
    m.receiveShadow = true;
    group.add(m);
  }
}

// What the water left behind, never within reach of the road.
function layProps() {
  const { still, box, roll, off, pools = [] } = place_;
  const free = (x, z, room) =>
    off(x, z) > HALF + room &&
    !(place_.hole && Math.hypot(x - place_.hole.x, z - place_.hole.z) < 21) &&
    !place_.houses?.some(h => Math.hypot(h[0] - x, h[1] - z) < 4) &&
    Math.hypot(x - place_.eye.x, z - place_.eye.z) > 5;
  const any = room => {
    for (let k = 0; k < 40; k++) {
      const x = box.x0 - 26 + roll() * (box.x1 - box.x0 + 56);
      const z = box.z0 - 14 + roll() * (box.z1 - box.z0 + 46);
      if (free(x, z, room)) return [x, z];
    }
    return null;
  };
  for (let k = 0; k < 90; k++) {
    const at = any(2.4);
    if (!at) continue;
    const s = 0.5 + roll() ** 3 * 3;
    if (off(...at) < HALF + 1.6 + s) continue;
    still.put(surfaces.rock, SHAPES.rock, place(at[0], landAt(...at) + s * 0.15, at[1], roll() * 6, s * 1.4, s * 0.8, s, roll()));
  }
  for (let k = 0; k < 9; k++) {
    const at = any(3);
    if (at)
      for (let n = 0; n < 1 + roll() * 3; n++)
        still.put(surfaces.dark, SHAPES.tyre, place(at[0] + roll(), landAt(...at) + 0.15 + n * 0.3, at[1] + roll(), 0, 1.1));
  }
  for (let k = 0; k < 8; k++) {
    const at = any(3.4);
    if (!at) continue;
    const y = landAt(...at);
    const t = roll() * 6;
    still.put(surfaces.wood, SHAPES.cone, place(at[0], y + 2, at[1], t, 0.7, 4.6, 0.7, 0.12));
    for (let n = 0; n < 4; n++) {
      const a = t + n * 1.7;
      still.put(
        surfaces.wood,
        SHAPES.cone,
        place(at[0] + Math.cos(a) * 0.8, y + 1.8 + n * 0.5, at[1] + Math.sin(a) * 0.8, a, 0.2, 2.1, 0.2, -0.95),
      );
    }
  }
  for (const [m, lean] of [
    [surfaces.red, 0.35],
    [surfaces.pale, -0.3],
    [surfaces.blue, 0.2],
  ]) {
    const at = any(5);
    if (at) boat(at[0], at[1], roll() * 6, m, lean);
  }
  for (let k = 0; k < 7; k++) {
    const at = any(3);
    if (!at) continue;
    const y = landAt(...at);
    const m = k % 2 ? surfaces.red : surfaces.yellow;
    still.put(m, SHAPES.ball, place(at[0], y + 0.5, at[1], 0, 1.5));
    still.put(m, SHAPES.cone, place(at[0] + 0.5, y + 1, at[1], 0, 0.9, 1.6, 0.9, -0.7));
  }
  // Depth staffs, striped, as high as the water was.
  for (let k = 0; k < 5; k++) {
    const at = any(2.5);
    if (!at) continue;
    const y = landAt(...at);
    for (let n = 0; n < 7; n++)
      still.put(n % 2 ? surfaces.pale : surfaces.red, SHAPES.box, place(at[0], y + 0.4 + n * 0.8, at[1], 0, 0.3, 0.8, 0.3));
  }
  // Reeds round the water.
  for (const p of pools)
    for (let k = 0; k < 46; k++) {
      const a = roll() * 6.28;
      const d = p.r * (0.62 + roll() * 0.34);
      const x = p.x + Math.cos(a) * d;
      const z = p.z + Math.sin(a) * d;
      if (off(x, z) > HALF + 1.6)
        still.put(surfaces.moss, SHAPES.cone, place(x, landAt(x, z) + 0.6, z, a, 0.16, 1.4 + roll(), 0.16, roll() * 0.4 - 0.2));
    }
  // A jetty high and dry on the western bank.
  const jx = box.x0 - 30;
  const jz = box.z0 + (box.z1 - box.z0) * 0.55;
  still.put(surfaces.wood, SHAPES.box, place(jx + 8, 6.2, jz, 0, 22, 0.3, 2.6));
  for (let k = 0; k < 6; k++)
    for (const e of [-1.1, 1.1]) still.put(surfaces.wood, SHAPES.box, place(jx + k * 3.8, 3, jz + e, 0, 0.3, 7.4, 0.3));
  boat(jx + 17, jz + 5, 1.2, surfaces.yellow, 0.4);
  layTowers();
}

// Four towers of loudspeakers, one for each part of the band. They shake as it plays.
function layTowers() {
  const { g: group, road, off } = place_;
  let k = 0;
  for (const piece of road.pieces) {
    if (k === 4) break;
    if (piece.n < (k * road.pieces.length) / 4 + 1 || piece.up || piece.level) continue;
    for (const side of [-1, 1]) {
      const at = spot(road, piece.s + piece.long / 2, side * (piece.half + 3.9));
      if (off(at.x, at.z) < 8.6 || (place_.hole && Math.hypot(at.x - place_.hole.x, at.z - place_.hole.z) < 21)) continue;
      const part = PARTS[k++];
      const tower = new THREE.Group();
      const cone = new THREE.MeshStandardMaterial({
        color: PALETTE[TINT[part]],
        emissive: PALETTE[TINT[part]],
        emissiveIntensity: 0,
        roughness: 0.6,
      });
      for (let n = 0; n < 3; n++) {
        const big = n < 2;
        const h = big ? 2.5 : 1.3;
        const y = big ? 0.8 + n * 2.6 : 5.35;
        const b = new THREE.Mesh(SHAPES.box, surfaces.dark);
        b.scale.set(3.1, h, 3.1);
        b.position.y = y;
        b.castShadow = true;
        tower.add(b);
        const rim = new THREE.Mesh(SHAPES.box, surfaces.rail);
        rim.scale.set(3.2, 0.12, 3.2);
        rim.position.y = y + h / 2;
        tower.add(rim);
        for (const [x, z, turn] of [
          [1.56, 0, -Math.PI / 2],
          [0, 1.56, 0],
        ])
          for (const s of big ? [0] : [-0.8, 0.8]) {
            const d = big ? 2.1 : 0.95;
            const put = (m, size, out) => {
              const c = new THREE.Mesh(SHAPES.tube, m);
              c.rotation.set(Math.PI / 2, 0, turn);
              c.scale.set(size, 0.1, size);
              c.position.set(x ? x + out : s, y, z ? z + out : s);
              tower.add(c);
              return c;
            };
            put(surfaces.rail, d * 1.12, 0);
            put(cone, d, 0.03);
            put(surfaces.dark, d * 0.8, 0.05).userData.out = 0.05;
            put(cone, d * 0.3, 0.09).userData.out = 0.09;
          }
      }
      tower.traverse(o => {
        o.userData.shared = true;
      });
      tower.position.set(at.x, -0.2, at.z);
      group.add(tower);
      place_.towers.push({ t: tower, cone, part });
      break;
    }
  }
}

// The dam closes the north. Its face still shows how high the water stood.
function layDam() {
  const { g: group, box, still } = place_;
  const long = box.x1 - box.x0 + PAST * 2;
  const high = 19;
  const z = box.z0 - 21;
  const x = (box.x0 + box.x1) / 2;
  const face = painter(2048, 256, (ink, w, h) => {
    const roll = dice(12);
    ink.fillStyle = css(HUES.wall);
    ink.fillRect(0, 0, w, h);
    for (let k = 0; k < 9; k++) {
      ink.fillStyle = css(k % 2 ? HUES.chalk : blendOf(HUES.wall, HUES.damp, 0.35 + k * 0.05));
      ink.globalAlpha = 0.55;
      ink.fillRect(0, h * (0.26 + k * 0.085), w, h * (0.03 + roll() * 0.04));
    }
    ink.globalAlpha = 0.5;
    ink.fillStyle = css(HUES.dark);
    for (let i = 0; i < w; i += 128) ink.fillRect(i, 0, 2, h);
    for (let i = 0; i < 90; i++) {
      ink.globalAlpha = 0.05 + roll() * 0.12;
      ink.fillRect(roll() * w, h * (0.1 + roll() * 0.4), 2 + roll() * 9, h * (0.2 + roll() * 0.6));
    }
    ink.globalAlpha = 0.85;
    ink.fillStyle = css(HUES.line);
    ink.font = '700 34px monospace';
    for (let i = 0; i < 4; i++)
      for (let n = 0; n < 5; n++) {
        ink.fillText(String(40 - n * 10), 190 + i * 512, h * (0.2 + n * 0.185));
        ink.fillRect(150 + i * 512, h * (0.16 + n * 0.185), 30, 4);
      }
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(long, high), stone('#ffffff', { map: face }));
  wall.position.set(x, high / 2 - 1.2, z - 1.2);
  wall.rotation.x = -0.12;
  wall.receiveShadow = true;
  group.add(wall);
  still.put(surfaces.side, SHAPES.box, place(x, high - 0.9, z - 5, 0, long, 1.2, 6));
  for (const e of [-2.2, -7.6]) still.put(surfaces.rail, SHAPES.box, place(x, high + 0.6, z + e, 0, long, 0.14, 0.14));
  for (let k = 0; k * 14 < long; k++) {
    const lx = box.x0 - PAST + 7 + k * 14;
    still.put(surfaces.rail, SHAPES.box, place(lx, high + 1.6, z - 2.4, 0, 0.2, 4.4, 0.2));
    still.put(surfaces.lamp, SHAPES.box, place(lx, high + 3.8, z - 1.9, 0, 0.5, 0.25, 1.3));
  }
  for (const dx of [-26, 18]) {
    still.put(
      surfaces.dark,
      SHAPES.tube,
      new THREE.Matrix4().compose(
        new THREE.Vector3(x + dx, 2.6, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
        new THREE.Vector3(3.6, 2.4, 3.6),
      ),
    );
    still.put(surfaces.water, SHAPES.box, place(x + dx, -0.2, z + 1.35, 0, 1.4, 3.6, 0.16));
    still.put(surfaces.side, SHAPES.box, place(x + dx, 1, z - 0.4, 0, 5.4, 6.4, 1.6));
  }
}

// Lamps by the road.
function layLamps() {
  const { road, off, still } = place_;
  for (const piece of road.pieces)
    if (piece.n % 4 === 2 && !piece.things.some(t => t.what === 'dark') && !piece.level && !piece.up) {
      const q = spot(road, piece.s + 2, -(piece.half + 1.8));
      if (off(q.x, q.z) < 6.5) continue;
      still.put(surfaces.rail, SHAPES.box, place(q.x, 3.2, q.z, q.angle, 0.22, 8, 0.22));
      const tip = spot(road, piece.s + 2, -(piece.half - 0.2));
      still.put(surfaces.rail, SHAPES.box, place((q.x + tip.x) / 2, 7.2, (q.z + tip.z) / 2, q.angle, 0.14, 0.14, 2.1));
      still.put(surfaces.lamp, SHAPES.box, place(tip.x, 7.08, tip.z, q.angle, 0.7, 0.16, 0.9));
      if (DARK) {
        const o = new THREE.Mesh(new THREE.CircleGeometry(7.5, 40).rotateX(-Math.PI / 2), surfaces.glow);
        const under = spot(road, piece.s + 2, -1.5);
        o.position.set(under.x, 0.05, under.z);
        o.renderOrder = 1;
        place_.g.add(o);
      }
    }
}

// What moves by itself: water, loudspeakers, and a bridge that turns to glass while the van is below it.
function livePlace(dt, below) {
  if (!calm()) {
    for (const f of place_.spin) f(dt);
    surfaces.beltOn.map.offset.y -= dt * 0.75;
    surfaces.beltBack.map.offset.y += dt * 0.75;
  }
  liveThings(race, dt);
  for (const { t, cone, part } of place_.towers) {
    const b = beat[part];
    cone.emissiveIntensity = (DARK ? 0.9 : 0.35) * b;
    if (!calm()) for (const c of t.children) if (c.userData.out) c.position[c.rotation.z ? 'x' : 'z'] = 1.56 + c.userData.out + b * 0.16;
  }
  const to = below ? DIM : 1;
  for (const m of place_.glass) {
    const o = THREE.MathUtils.damp(m.opacity, to, 9, dt);
    const clear = o < 0.985;
    m.opacity = clear ? o : 1;
    if (m.transparent !== clear) {
      m.transparent = clear;
      m.needsUpdate = true;
    }
  }
}
