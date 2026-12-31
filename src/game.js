// ---- The race on screen: input, camera, van, sounds and dials. The rules are in race.js and the parts it uses. ----
const TICKS = 1 / 120, HOLD = 2.8, SPEEDS = [60, 70, 80, 90, 100], STYLES = ['turn', 'point'], TRACK_IDS = TRACKS.map(t => t.id);
const picked = (key, among, first) => { const v = saved.get(key, first); return among.includes(v) ? v : first; };
let mode = 'race', track = picked('track', TRACK_IDS, TRACK_IDS[0]), style = picked('style', STYLES, 'turn'), tempo = picked('tempo', SPEEDS, 100), autoGas = saved.get('autoGas', false) === true, showGhost = saved.get('showGhost', true) !== false;
let race, demo, wheel = 'keys', left = 0, done = 0, van_, ghost_, ring, spotMark, rideNoise = null, eye = null, mapCard = null, mapFit = null, scrape = 0, hinted = '', slidFor = 0, gapAt = -1, tickBy = 0;
const ROADS = new Map(), trackOf = id => TRACKS.find(t => t.id === id), roadOf = id => { if (!ROADS.has(id)) ROADS.set(id, buildRoad(trackOf(id))); return ROADS.get(id); };
const lapKey = () => `lap-${track}-${markOf(trackOf(track))}-${tempo}`, bestKey = () => `best-${track}-${tempo}`, formatLap = s => formatScore(s * 1000), kept = () => { const lap = saved.get(lapKey(), null); return sound_(lap) ? lap : null; };
const bestLine = lap => lap ? say('bestLap', { time: formatLap(lap.time) }) : say('noBest');

function build() {
  buildGlow(0.42, 0.78); materials(); readyVans(); buildTest(); buildDust();
  van_ = vanView(new THREE.Color(PALETTE.accent)); ghost_ = ghostView(); scene.add(van_, ghost_);
  const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  // The ring round the van, with a nose that says which way it looks; and where it will come down.
  ring = new THREE.Group(); const nose = new THREE.Shape(); nose.moveTo(4.3, 0); nose.lineTo(3.2, 0.75); nose.lineTo(3.2, -0.75); nose.closePath(); ring.add(new THREE.Mesh(new THREE.RingGeometry(2.75, 2.98, 48).rotateX(-Math.PI / 2), flat(PALETTE.accent, 0.85)), new THREE.Mesh(new THREE.ShapeGeometry(nose).rotateX(-Math.PI / 2), flat(PALETTE.accent, 0.95)));
  spotMark = new THREE.Group(); spotMark.add(new THREE.Mesh(new THREE.CircleGeometry(1.5, 28).rotateX(-Math.PI / 2), flat('#000000', 0.38)), new THREE.Mesh(new THREE.RingGeometry(1.9, 2.15, 36).rotateX(-Math.PI / 2), flat(PALETTE.yellow, 0.9))); if (DARK) { const beam = new THREE.Mesh(new THREE.PlaneGeometry(15, 9).rotateX(-Math.PI / 2).translate(9.6, 0.05, 0), new THREE.MeshBasicMaterial({ map: painter(256, 128, (c, w, h) => { c.fillStyle = '#000000'; c.fillRect(0, 0, w, h); c.filter = 'blur(9px)'; for (const y of [50, 78]) { const f = c.createLinearGradient(0, 0, w, 0); f.addColorStop(0, '#8d8468'); f.addColorStop(0.5, '#3b372b'); f.addColorStop(0.95, '#000000'); c.fillStyle = f; c.beginPath(); c.moveTo(8, y - 7); c.lineTo(w, y - 40); c.lineTo(w, y + 40); c.lineTo(8, y + 7); c.fill(); } }), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); ring.beam = beam; ring.add(beam); }
  scene.add(ring, spotMark); for (const o of [...ring.children, ...spotMark.children]) o.renderOrder = 1;
  const row = (id, list, now, act) => list.map(([value, text]) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => { act(value); paintTitle(); urge(`${text}. ${$(id === 'tracks' ? 'about' : 'way').textContent}`); }; b.dataset.value = value; $(id).append(b); return b; });
  row('tracks', TRACK_IDS.map(t => [t, say(`t_${t}`)]), track, chooseTrack); row('styles', [['turn', say('turnStyle')], ['point', say('pointStyle')]], style, chooseStyle); $('tracks').setAttribute('aria-label', say('optTrack')); $('styles').setAttribute('aria-label', say('optSteer'));
  $('begin').onclick = event => { wheel = event.detail ? 'mouse' : 'keys'; go(); }; $('again').onclick = event => { wheel = event.detail ? 'mouse' : wheel; go(); }; $('to-sound').onclick = () => { setMode('sound'); startRound(); }; $('restart').onclick = () => startRound(); $('other').onclick = () => { otherTrack(); go(); }; $('to-title').onclick = $('to-title-too').onclick = toTitle;
  setMode('race'); paintTitle();
}
const go = () => { setMode('race'); startRound(); };
function chooseTrack(id) { if (track === id) return; track = id; saved.set('track', id); setMode('race'); reset(); } function chooseStyle(s) { style = s; saved.set('style', s); } const otherTrack = () => chooseTrack(TRACK_IDS[(TRACK_IDS.indexOf(track) + 1) % TRACK_IDS.length]);
function paintTitle() { for (const [id, now] of [['tracks', track], ['styles', style]]) for (const b of $(id).querySelectorAll('button')) { b.classList.toggle('on', b.dataset.value === now); b.setAttribute('aria-pressed', b.dataset.value === now); } put_('about', sentences([say(`a_${track}`), bestLine(kept())], LANG)); put_('way', say(`s_${style}`)); }
function toTitle() { setMode('race'); reset(); show('title'); paintTitle(); }

// The race and the sound test share one window: each has its own things, lens and light.
function setMode(next) {
  mode = next; const racing = mode === 'race'; document.body.classList.toggle('race', racing); document.body.classList.toggle('sound', !racing); testRoom.visible = !racing;
  if (racing && place_?.id !== track) { buildPlace(trackOf(track), roadOf(track)); place_.id = track; drawMap(); clearDust(); }
  for (const o of [place_.g, van_, ghost_, ring, spotMark, marks, bits_]) o.visible = racing;
  camera.fov = racing ? 25 : 50; camera.near = racing ? 5 : 0.1; camera.far = racing ? 420 : 200; camera.updateProjectionMatrix(); scene.fog.near = racing ? 130 : 30; scene.fog.far = racing ? 260 : 70;
  const wide = racing ? 48 : 20; Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: racing ? 190 : 50 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = racing ? 0.12 : 0; if (sun.shadow.mapSize.x !== 2048) { sun.shadow.mapSize.set(2048, 2048); sun.shadow.map?.dispose(); sun.shadow.map = null; } if (!racing) { sun.position.set(6, 15, 8); sun.target.position.set(0, 0, 0); } if (!sun.target.parent) scene.add(sun.target);
  eye = null; resized();
}
function resized() { fitPixels(); if (mode === 'sound') fitTest(); }

function reset() {
  if (mode === 'sound') { resetTest(); return; }
  const t = trackOf(track), lap = kept(); race = newRace(roadOf(track), { laps: LAPS, ghost: lap, pulse: 120 / SONGS[t.song].bpm * tempo / 100 }); demo = newDriver(race.road, race.van, { seed: 3 }); best = lap ? Math.round(lap.time * 1000) : null; score = 0;
  openStage(t.song, FIXED_SEED ? 1 : Date.now()); left = 0; done = 0; hinted = ''; slidFor = 0; gapAt = -1; put_('gap', ''); put_('leads', ''); clearDust(); for (const v of [van_]) Object.assign(v, { tip: 0, lean: 0, press: 0, pushed: 0 });
}

// ---- Hands on the wheel. Whoever acted last holds it: keys, mouse or gamepad.
const held = () => ({ across: (isHeld('right') ? 1 : 0) - (isHeld('left') ? 1 : 0), down: (isHeld('down') ? 1 : 0) - (isHeld('up') ? 1 : 0) });
function stick() { try { for (const p of navigator.getGamepads()) if (p?.connected) { const [x, y] = p.axes, d = Math.hypot(x, y); return d > 0.22 ? { x, y, d } : null; } } catch {} return null; }
function hands() {
  const { across, down } = held(), hand = isHeld('hand'), s = stick(), gas = (isHeld('gas') ? 1 : 0) - (isHeld('brake') ? 1 : 0), { van } = race;
  if (s) wheel = 'pad'; else if (across || down) wheel = wheel === 'pad' && gas ? 'pad' : 'keys'; else if (wasClicked(0) || wasClicked(2)) wheel = 'mouse';
  if (wheel === 'mouse') {
    const at = pickPlane(van.y + 0.5), dx = at ? at.x - van.x : 0, dz = at ? at.z - van.z : 0; hands.at = at;
    if (Math.hypot(dx, dz) < 4.5) return { gas: speedOf(van) > 2 ? -1 : 0, steer: 0, hand: hands.right };
    return { point: Math.atan2(dz, dx), hand: hands.right };
  }
  if (style === 'point') {
    if (gas < 0) return { gas: -1, steer: 0, hand };
    const point = s ? pointOf(s.x, s.y) : pointOf(across, down); return point === null ? { gas: gas || (autoGas ? 1 : 0), steer: 0, hand } : { point, hand };
  }
  if (s) return { gas, steer: clamp(Math.sign(s.x) * Math.max(0, Math.abs(s.x) - 0.18) / 0.72, -1, 1), hand };
  return { gas: clamp(gas - down, -1, 1), steer: across, hand };
}
renderer.domElement.addEventListener('pointerdown', event => { if (event.button === 2) hands.right = true; }); addEventListener('pointerup', event => { if (event.button === 2) hands.right = false; }); hands.right = false;

function update(dt) {
  if (mode === 'sound') { updateTest(); return; }
  if (wasPressed('info')) urge(whereItStands()); if (wasPressed('rescue') && running(race) && !race.down && !race.over) rescue(race);
  const wish = race.over ? think(demo, race, dt) : hands(); left += dt * tempo / 100;
  while (left >= TICKS) { left -= TICKS; tick(race, wish, TICKS, { auto: autoGas }); conduct(show_, race); for (const e of race.events.splice(0)) happen(e); }
  if (race.over && (done += dt) > HOLD) finishRace();
}
const byNow = () => { const by = race.over ? null : gap(race), n = by === null ? 0 : Math.round(Math.abs(by) * 10) / 10; return n ? say(by > 0 ? 'gapBehind' : 'gapAhead', { n }) : ''; };
const whereItStands = () => sentences([say('raceStands', { track: say(`t_${track}`), n: Math.min(race.laps, race.lap + 1), of: race.laps, time: formatLap(race.lapTime), best: bestLine(race.record), speed: Math.round(speedOf(race.van) * 3.6) }), byNow()], LANG);
const SPARK = blendOf(PALETTE.yellow, '#ffffff', 0.4), DUST = blendOf(HUES.mud, '#ffffff', 0.25), SMOKE = blendOf(FG, BG, 0.35);

function happen(e) {
  const { van } = race;
  if (e.what === 'count') { countdown(e.n); if (e.n) { noise(0.03, 0.5, 6000); sound(1900, 0.04, 'triangle', 1500, 0.3); if (e.n === COUNT) tell(say('ready')); } else { urge(say('go')); herald(say('go'), 0.9); sound(880, 0.35, 'square', 880, 0.08); } }
  if (e.what === 'land' && e.flew > 0.15) { const k = clamp(e.hard / 12, 0.2, 1); van_.press = -k; noise(0.18 + k * 0.12, 0.35 + k * 0.4, 260); sound(95, 0.2, 'sine', 42, 0.4 * k); if (!calm()) shake = Math.max(shake, 0.32 * k); puff(van.x, van.y + 0.2, van.z, 8 + 14 * k, DUST, { speed: 5 * k + 1.5, size: 0.55, rise: 1, vx: van.vx * 0.3, vz: van.vz * 0.3 }); }
  if (e.what === 'knock') { const k = clamp(e.hard / 14, 0.15, 1); noise(0.1 + k * 0.1, 0.25 + k * 0.4, 900); sound(170, 0.12, 'square', 70, 0.1 * k); if (!calm()) shake = Math.max(shake, 0.4 * k); puff(e.x, van.y + 0.9, e.z, 5 + 16 * k, SPARK, { speed: 7 * k + 2, size: 0.16, grow: 0, life: 0.35, rise: 4, fall: 14, vx: van.vx * 0.4, vz: van.vz * 0.4 }); }
  if (e.what === 'scrape') { scrape = 0.08; if (Math.random() < 0.2) puff(e.x, van.y + 0.9, e.z, 1, SPARK, { speed: 2, size: 0.13, grow: 0, life: 0.3, rise: 3, fall: 14, vx: van.vx * 0.5, vz: van.vz * 0.5 }); }
  if (e.what === 'fell') { herald(say('fell')); urge(say('fell')); sound(420, 0.6, 'triangle', 90, 0.2); }
  if (e.what === 'back') { eye = null; van_.press = -0.4; sound(300, 0.15, 'triangle', 600, 0.15); }
  if (e.what === 'wrong') { herald(say('wrong'), 2); urge(say('wrong')); }
  if (e.what === 'lap') {
    const time = formatLap(e.time), text = e.best ? say('newBestLap', { time }) : say('lapDone', { time }); if (e.best) { saved.set(lapKey(), race.record); score = Math.round(race.record.time * 1000); }
    herald(e.last ? say('lastNow') : text, 2.4); tell(text); if (e.last) urge(say('lastNow')); sound(e.best ? 660 : 520, 0.14, 'triangle', e.best ? 1320 : 780, 0.2); log('info', 'lap', { track, tempo, style, wheel, time: e.time });
  }
  if (e.what === 'over') { show_.done = true; herald(say('finished'), HOLD); }
}
function countdown(n) { $('count').className = n ? 'show' : 'show go'; [...$('count').children].forEach((d, i) => d.classList.toggle('lit', i < COUNT + 1 - n)); if (!n) setTimeout(() => { $('count').className = ''; }, 700); }
function finishRace() {
  score = Math.round(race.over.fastest * 1000); const { time, fastest } = race.over;
  endRound(true, { title: say('finished'), detail: say('result', { time: formatLap(time), lap: formatLap(fastest) }) }); $('over-best').textContent ||= bestLine(race.record); hush();
}

// ---- What the van sounds like: an engine under the music, tyres that complain, and iron on iron.
function ride() {
  if (!_audio || _audio.state !== 'running') return; const { van } = race, on = state === 'playing' && mode === 'race' && !_muted, pace = Math.abs(ahead(van)), t = _audio.currentTime;
  if (!rideNoise) { const amp = v => { const g = _audio.createGain(); g.gain.value = v; return g; }, low = _audio.createBiquadFilter(), engine = amp(0), squeal = amp(0), iron = amp(0), high = _audio.createBiquadFilter(), harsh = _audio.createBiquadFilter(); low.type = 'lowpass'; high.type = harsh.type = 'bandpass'; high.frequency.value = 950; high.Q.value = 7; harsh.frequency.value = 2600; harsh.Q.value = 1.4;
    const buffer = _audio.createBuffer(1, _audio.sampleRate, _audio.sampleRate), data = buffer.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1; const hiss_ = _audio.createBufferSource(); hiss_.buffer = buffer; hiss_.loop = true; hiss_.start(); hiss_.connect(high).connect(squeal).connect(speakers()); hiss_.connect(harsh).connect(iron).connect(speakers());
    rideNoise = { engine, squeal, iron, low, high, tones: [1, 0.5].map(k => { const o = _audio.createOscillator(); o.type = 'sawtooth'; o.connect(low); o.start(); return [o, k]; }) }; low.connect(engine).connect(speakers()); }
  const gear = Math.min(3, Math.floor(pace / 7.5)), f = 44 + gear * 8 + (pace - gear * 7.5) * 6.4 + (van.air ? 34 : 0), drift = van.air ? 0 : clamp((Math.abs(slide(van)) - 2.2) / 5, 0, 1), waiting = !running(race);
  for (const [o, k] of rideNoise.tones) o.frequency.setTargetAtTime((waiting ? 52 + Math.sin(t * 5) * 6 : f) * k, t, 0.04); rideNoise.low.frequency.setTargetAtTime(320 + pace * 14, t, 0.06); rideNoise.engine.gain.setTargetAtTime(on ? 0.055 : 0, t, 0.05); rideNoise.squeal.gain.setTargetAtTime(on ? drift * 0.34 : 0, t, 0.05); rideNoise.high.frequency.setTargetAtTime(760 + pace * 14, t, 0.08); rideNoise.iron.gain.setTargetAtTime(on && scrape > 0 ? 0.16 : 0, t, 0.02);
}
function hush() { if (rideNoise) for (const k of ['engine', 'squeal', 'iron']) rideNoise[k].gain.setTargetAtTime(0, _audio.currentTime, 0.05); }

// ---- Pictures
const VIEW_FROM = (down => new THREE.Vector3(Math.cos(down) * Math.SQRT1_2, Math.sin(down), Math.cos(down) * Math.SQRT1_2))(40 * Math.PI / 180);
function draw(dt) {
  const going = state === 'playing', racing = mode === 'race'; document.body.classList.toggle('playing', going);
  feed(dt, going, racing ? race.count / (tempo / 100) : 0, racing ? raceNews : testNews);
  if (!racing) { drawTest(dt); return; }
  // On the title a driver of its own goes round, so that the place is seen as it is in a race.
  if (state === 'title') { if (race.count > 0) race.count = 0; tickBy += calm() ? 0 : dt; while (tickBy >= TICKS) { tickBy -= TICKS; tick(race, think(demo, race, TICKS), TICKS); for (const e of race.events.splice(0)) if (e.what === 'land' && e.flew > 0.15) van_.press = -0.5; if (race.over) reset(); } }
  const live = going || state === 'title'; drawVan(live ? dt : 0, live ? (going && running(race) && !race.down ? left : 0) : 0, live); drawGhost(going); blowDust(live ? dt : 0); livePlace(live ? dt : 0, place_.under.has(race.at.piece.n)); look(dt); scrape = Math.max(0, scrape - dt); ride(); dials(going);
}
function drawVan(dt, more, live) {
  const { van, at } = race, v = van_, damp = (a, b, k) => THREE.MathUtils.damp(a, b, k, dt), pace = ahead(van), side = slide(van), x = van.x + van.vx * more, z = van.z + van.vz * more, y = van.y + (van.air ? van.vy * more : 0);
  const face = Math.cos(van.angle - at.angle), tip = van.air ? clamp(van.vy * 0.035, -0.3, 0.3) : Math.atan(at.slope) * face, push = dt ? (pace - (v.was ?? pace)) / dt : 0; v.was = pace;
  v.tip = damp(v.tip, tip, van.air ? 5 : 16); v.lean = damp(v.lean, clamp(side * 0.03 - van.spin * pace * 0.0042, -0.2, 0.2), 9); v.pushed = damp(v.pushed, clamp(push * 0.004, -0.09, 0.07), 7); v.press = damp(v.press, 0, 6.5);
  v.position.set(x, y, z); v.rotation.set(0, -(van.angle + van.spin * more), v.tip, 'YXZ'); v.body.position.y = v.press * 0.3 + (van.air ? 0.1 : 0) + (live && !calm() ? Math.sin(race.time * 31) * 0.012 * Math.min(1, Math.abs(pace) / 8) : 0); v.body.rotation.set(-v.lean, 0, v.pushed, 'YXZ');
  v.turned = damp(v.turned ?? 0, clamp(van.spin / 2.4, -1, 1) * 0.5 - (Math.abs(side) > 1.5 ? clamp(side * 0.05, -0.35, 0.35) * -1 : 0), 14); v.wheels.forEach(({ hub, roll }, i) => { if (i < 2) hub.rotation.y = -v.turned; hub.position.y = 0.4 - (van.air ? 0.13 : 0); roll.rotation.z -= pace * dt / 0.4; });
  v.cone.emissiveIntensity = 0.15 + (state === 'playing' ? beat.guitar : 0) * 0.8; if (!calm()) for (const c of v.cones) c.position.x = 0.78 + beat.guitar * 0.05;
  ring.position.set(x, van.air ? at.y : y, z); ring.rotation.set(0, -van.angle, Math.atan(at.slope) * face, 'YXZ'); ring.visible = !race.down; ring.children[0].visible = ring.children[1].visible = state !== 'title';
  // In the air: a dark spot below it, and a ring where it will come down.
  spotMark.visible = van.air && van.high > 0.08 && !race.down && !race.off; if (spotMark.visible) { const [blob, goal] = spotMark.children; blob.position.set(x, at.y + 0.05, z); blob.rotation.z = Math.atan(at.slope) * face; let px = van.x, py = van.y, pz = van.z, vy = van.vy, o = at; for (let k = 0; k < 40 && (k < 2 || py > o.y); k++) { vy -= FALL * 0.05; py += vy * 0.05; px += van.vx * 0.05; pz += van.vz * 0.05; o = onRoad(race.road, px, pz, o.piece.n); } goal.position.set(px, o.y + 0.06, pz); }
  if (!live || van.air || race.down) return;
  // Marks and smoke where the tyres slide, dust on soft ground.
  const cos = Math.cos(van.angle), sin = Math.sin(van.angle), sliding = Math.abs(side) > 2.6, soft = groundAt(at).drag > 0 && Math.abs(pace) > 4; slidFor = sliding ? slidFor + dt : 0;
  if (sliding || soft) for (const s of [-0.9, 0.9]) { const bx = van.x - cos * 1.3 - sin * s, bz = van.z - sin * 1.3 + cos * s, way = Math.atan2(van.vz, van.vx); if (sliding) mark(bx, at.y, bz, way, speedOf(van) * dt + 0.35, Math.atan(at.slope) * Math.cos(way - at.angle)); if (Math.random() < (soft ? 0.5 : 0.35)) puff(bx, at.y + 0.2, bz, 1, soft ? DUST : SMOKE, { speed: 0.8, size: 0.42, life: 0.6, vx: van.vx * 0.15, vz: van.vz * 0.15 }); }
}
function drawGhost(going) {
  const lap = race.ghost, on = going && showGhost && lap && race.way > 0 && !race.over && race.lapTime < lap.time; ghost_.visible = !!on; if (!on) return;
  const p = ghostAt(lap, race.lapTime + left); ghost_.position.set(p.x, p.y, p.z); ghost_.rotation.set(0, -p.angle, Math.atan(onRoad(race.road, p.x, p.z, spot(race.road, p.way).piece.n).slope), 'YXZ'); ghost_.wheels.forEach(w => { w.roll.rotation.z -= 0.4; });
}
// The camera never turns. It looks a little ahead of the van, and stays level while the van is in the air.
function look(dt) {
  const { van, at } = race, title = state === 'title', fresh = !eye; eye ??= { x: 0, z: 0, y: at.y, far: 0 }; const ease = (a, b, k) => fresh || calm() ? b : THREE.MathUtils.damp(a, b, k, dt), lead = title || !running(race) ? 0.35 : 0.62;
  eye.x = ease(eye.x, van.vx * lead, 2.6); eye.z = ease(eye.z, van.vz * lead, 2.6); eye.y = ease(eye.y, at.y, 3); if (calm()) { eye.x = van.vx * 0.3; eye.z = van.vz * 0.3; }
  const v = Math.tan(camera.fov * Math.PI / 360), h = v * camera.aspect, want = Math.max(58 / (2 * h), 33 / (2 * v)) * (title ? 1.25 : 1); eye.far = ease(eye.far || want, want, 3);
  const shift = title && innerWidth > 700 ? -13 : 0, x = van.x + van.vx * left + eye.x + shift * Math.SQRT1_2, z = van.z + van.vz * left + eye.z - shift * Math.SQRT1_2, y = eye.y + 0.5; camera.position.set(x, y, z).addScaledVector(VIEW_FROM, eye.far); camera.lookAt(x, y, z);
  sun.target.position.set(x - 2, y, z - 2); sun.position.set(x - 58, y + 74, z + 16);
}

// ---- Dials
function drawMap() {
  const c = document.createElement('canvas'); c.width = 340; c.height = 240; const { road } = place_, turn = (x, z) => [(x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2 * 0.72], all = Array.from({ length: 160 }, (_, i) => { const p = spot(road, i / 160 * road.length); return [...turn(p.x, p.z), p.y]; }), xs = all.map(p => p[0]), ys = all.map(p => p[1] - p[2] * 0.8), k = Math.min(300 / (Math.max(...xs) - Math.min(...xs)), 200 / (Math.max(...ys) - Math.min(...ys)));
  const ox = 170 - k * (Math.max(...xs) + Math.min(...xs)) / 2, oy = 120 - k * (Math.max(...ys) + Math.min(...ys)) / 2; mapFit = (x, z, y = 0) => { const [a, b] = turn(x, z); return [ox + a * k, oy + (b - y * 0.8) * k]; };
  const g = c.getContext('2d'), line = (list, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'butt'; g.beginPath(); list.forEach((p, i) => { g[i ? 'lineTo' : 'moveTo'](ox + p[0] * k, oy + (p[1] - p[2] * 0.8) * k); }); g.stroke(); }, ring_ = [...all, all[0], all[1]], raised = all.filter(p => p[2] > 1.5);
  line(ring_, 17, PALETTE.background); line(ring_, 11, css(blendOf(FG, BG, 0.25))); if (raised.length) { line(raised, 19, PALETTE.background); line(raised, 11, css(blendOf(FG, DARK ? '#ffffff' : '#000000', 0.3))); } const a = mapFit(spot(road, 0, -7).x, spot(road, 0, -7).z), b = mapFit(spot(road, 0, 7).x, spot(road, 0, 7).z); g.strokeStyle = PALETTE.accent; g.lineWidth = 6; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); mapCard = c;
}
const raceNews = was => { const { leader } = heard; put_('leads', leader ? `♪ ${say('playing', { song: SONGS[heard.song].title, part: say(leader) })}` : ''); };
function dials(going) {
  if (!going) return; const { van } = race; put_('lap', say('lapOf', { n: Math.min(race.laps, race.lap + 1), of: race.laps })); put_('clock', formatLap(race.over ? race.over.times.at(-1) : race.lapTime)); put_('record', bestLine(race.record)); const kmh = String(Math.round(speedOf(van) * 3.6)); if (kmh !== dials.kmh) { dials.kmh = kmh; $('kmh').innerHTML = `${kmh} <small>km/h</small>`; }
  // How far from the ghost: said anew at each tile, so that it can be read.
  if (race.at.piece.n !== gapAt) { gapAt = race.at.piece.n; const by = race.over ? null : gap(race); put_('gap', by === null || Math.abs(by) > 60 ? '' : `${by > 0 ? '+' : '−'}${Math.abs(by).toLocaleString(LANG, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`); $('gap').className = by > 0 ? 'off' : 'up'; }
  const hint = !running(race) ? (wheel === 'mouse' ? 'kMouse' : `s_${style}`) : pots.done < 1 ? 'tuningNow' : race.times.length < 1 && race.time > 3 && style === 'turn' && wheel === 'keys' ? 'hintBrake' : ''; const sum = hint === 'tuningNow' ? `${hint}${Math.floor(pots.done * 100)}` : hint; if (sum !== hinted) { hinted = sum; if (hint) fill($('hint'), hint, { n: Math.floor(pots.done * 100) }); else $('hint').textContent = ''; }
  const c = $('map').getContext('2d'), dot = (p, r, color) => { const [x, y] = mapFit(p.x, p.z, p.y); c.fillStyle = PALETTE.background; c.beginPath(); c.arc(x, y, r + 4, 0, 7); c.fill(); c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }; c.clearRect(0, 0, 340, 240); c.drawImage(mapCard, 0, 0); if (ghost_.visible) dot(ghostAt(race.ghost, race.lapTime), 6, css(blendOf(FG, PALETTE.cyan, 0.4))); dot(van, 10, PALETTE.accent);
}

// ---- Screens around the race
function screenInput(key) {
  const has = action => ACTIONS[action].includes(key);
  if (state === 'title') {
    const by = has('left') ? -1 : has('right') ? 1 : 0, to = has('up') || has('down');
    if (by) { otherTrack(); paintTitle(); urge(`${say(`t_${track}`)}. ${$('about').textContent}`); return true; } if (to) { chooseStyle(STYLES[1 - STYLES.indexOf(style)]); paintTitle(); urge(`${say(`${style}Style`)}. ${$('way').textContent}`); return true; }
    if (key === 't') { $('to-sound').click(); return true; } if (has('action')) { wheel = 'keys'; go(); return true; } return false;
  }
  if (key === 't') { toTitle(); return true; } if (key === 'n') { otherTrack(); go(); return true; } if (has('action')) { go(); return true; } return false;
}
function pausedInput(key) { if (key === 't') toTitle(); if (key === 'n') startRound(); }
function gameOptions(setting) {
  const keep = (key, value) => saved.set(key, value), again = () => { if (_optionsFrom !== 'title') return; reset(); paintTitle(); };
  setting(say('optSteer'), [say('turnStyle'), say('pointStyle')], STYLES.indexOf(style), n => { chooseStyle(STYLES[n]); paintTitle(); });
  setting(say('optGas'), [say('byHand'), say('auto')], autoGas ? 1 : 0, n => { autoGas = n === 1; keep('autoGas', autoGas); });
  setting(say('optSpeed'), SPEEDS.map(n => say('percent', { n })), SPEEDS.indexOf(tempo), n => { if (tempo === SPEEDS[n]) return; tempo = SPEEDS[n]; keep('tempo', tempo); if (mode === 'race' && _optionsFrom !== 'title') { reset(); _optionsFrom = 'title'; } again(); });
  setting(say('optGhost'), [say('on'), say('off')], showGhost ? 0 : 1, n => { showGhost = n === 0; keep('showGhost', showGhost); });
}
