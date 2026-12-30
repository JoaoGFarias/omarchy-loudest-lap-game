// ---- The sound test: four amplifiers in race order, and the buttons. What is played is in song.js, how it sounds in band.js. ----
const DARK = PALETTE.mode === 'dark', clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TINT = { guitar: 'red', bass: 'blue', drums: 'yellow', keys: 'green' }, SONG_IDS = Object.keys(SONGS), AHEAD = 0.25, DECIDE = 0.12;
const pots = kitchen(48000), stacks = {}, beat = {}, cards = {};
let hall = null, quietAt = 0, show_ = null, crew = null, nextAt = 0, bars = [], heard = null, loud = null, chosen = 0, seenTo = 0, tone = GUITARS.includes(saved.get('guitar', '')) ? saved.get('guitar', '') : 'crunch', lates = 0;

function build() {
  buildGlow(0.4, 0.7);
  const ground = new THREE.Color(PALETTE.background), mix = (name, k) => new THREE.MeshStandardMaterial({ color: ground.clone().lerp(new THREE.Color(PALETTE[name]), k), roughness: 0.7 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(17, 0.2, 5), mix('foreground', 0.18)); floor.position.y = -0.1; floor.receiveShadow = true; scene.add(floor);
  // The best place is on the left and nearest, on the highest step.
  for (let i = 0; i < 4; i++) { const h = 0.8 - i * 0.2, step = new THREE.Mesh(new THREE.BoxGeometry(3.3, h, 3), mix('foreground', 0.3)); step.position.set(placeX(i), h / 2, 0); step.receiveShadow = true; scene.add(step); }
  const shapes = { guitar: new THREE.ConeGeometry(0.3, 0.6, 3), bass: new THREE.BoxGeometry(0.5, 0.5, 0.3), drums: new THREE.CylinderGeometry(0.35, 0.35, 0.3, 20), keys: new THREE.TorusGeometry(0.28, 0.1, 10, 24) };
  PARTS.forEach((part, i) => {
    const g = new THREE.Group(), box_ = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.2), mix('foreground', 0.42)); box_.position.y = 1.1; g.add(box_);
    const cone = new THREE.MeshStandardMaterial({ color: PALETTE[TINT[part]], emissive: PALETTE[TINT[part]], emissiveIntensity: 0, roughness: 0.6 }), cones = [];
    for (const [x, y] of [[-0.55, 0.6], [0.55, 0.6], [-0.55, 1.6], [0.55, 1.6]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.26, 0.12, 24), cone); c.rotation.x = Math.PI / 2; c.position.set(x, y, 0.62); g.add(c); cones.push(c); }
    const sign = new THREE.Mesh(shapes[part], cone); sign.position.y = 2.65; g.add(sign);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.part = part; } }); scene.add(g); stacks[part] = { g, cones, cone, sign }; beat[part] = 0; g.position.set(placeX(i), 0.8 - i * 0.2, 0);
    const card = document.createElement('div'); card.className = 'card'; card.setAttribute('role', 'group'); card.innerHTML = '<h2></h2><p></p><div></div>';
    const button = (key, act) => { const b = document.createElement('button'); b.textContent = say(key); b.setAttribute('aria-label', `${say(part)}: ${say(key)}`); b.onclick = act; card.lastChild.append(b); return b; };
    cards[part] = { card, name: card.children[0], says: card.children[1], front: button('toFront', () => front(part)), up: button('ahead', () => shift(part, -1)), down: button('behind', () => shift(part, 1)), hush: button('hush', () => toggle(part)) };
    card.setAttribute('aria-label', say(part)); $('band').append(card);
  });
  $('b-song').onclick = otherSong; $('b-guitar').onclick = otherGuitar; $('b-section').onclick = nextSection; $('b-last').onclick = lastLap; fill($('b-section'), 'nextPart'); fill($('b-last'), 'lastLap'); $('band').setAttribute('aria-label', say('title'));
}
const placeX = i => (i - 1.5) * 3.8;
function resized() { const narrow = innerWidth < 701; fitCamera(15.6, 7.5, { tilt: 0.42, target: [0, narrow ? -4 : 0.6, 1.4], margin: 0.96 }); fitPixels(); }
function reset() { score = 0; show_ = openShow(SONGS, SONG_IDS[0], { seed: FIXED_SEED ? 1 : Date.now() }); heard = null; nextAt = 0; bars = []; chosen = 0; paint(); }
function herald(text, seconds = 1.6) { $('herald').textContent = text; $('herald').className = 'show'; clearTimeout(herald.timer); herald.timer = setTimeout(() => { $('herald').className = ''; }, seconds * 1000); }

// ---- What the buttons and keys do
const front = part => { askFront(show_, part); paint(); }, shift = (part, by) => { askMove(show_, part, by); paint(); };
function toggle(part) { if (show_.out.has(part) && !show_.ask[part]) mend(show_, part); else { wreck(show_, part); crew?.hush(part, true); } paint(); }
const planned = () => show_.ask.song ?? show_.id, rising = () => (show_.ask.up ?? show_.up) > 0;
function otherSong() { askSong(show_, SONG_IDS[(SONG_IDS.indexOf(planned()) + 1) % SONG_IDS.length]); paint(); }
function otherGuitar() { tone = GUITARS[(GUITARS.indexOf(tone) + 1) % GUITARS.length]; saved.set('guitar', tone); crew?.setGuitar(tone); paint(); urge(say('sound', { name: say(tone) })); }
function nextSection() { askSection(show_); paint(); }
function lastLap() { askLastLap(show_, !rising()); paint(); }
const whereNow = () => heard ? say('bar', { part: say(heard.section), n: heard.at + 1, of: heard.of }) : '';
const standing = () => say('stands', { song: SONGS[planned()].title, where: whereNow(), order: wanted(show_).map(p => say(p)).join(', '), out: [...show_.out].map(p => say(p)).join(', ') || say('nobody') });

// The words on the page. Only what changed is touched.
function paint() {
  const order = wanted(show_), now = heard?.order ?? show_.order;
  order.forEach((part, i) => {
    const c = cards[part], quiet = show_.out.has(part) && !show_.ask[part], soon = now.indexOf(part) !== i || (show_.out.has(part) && !quiet), sum = [i, quiet, soon, heard?.leader === part, chosen === i].join();
    if (c.sum === sum) return; c.sum = sum;
    c.card.style.order = i; c.card.classList.toggle('first', chosen === i); c.card.classList.toggle('quiet', quiet);
    c.name.textContent = `${say(part)} · ${say('place', { n: i + 1 })}`; c.says.textContent = quiet ? say('quiet') : soon ? say('soon') : heard?.leader === part ? say('leads') : '\u00a0';
    c.hush.textContent = say(quiet ? 'revive' : 'hush'); c.hush.setAttribute('aria-label', `${say(part)}: ${say(quiet ? 'revive' : 'hush')}`); c.up.disabled = i === 0; c.down.disabled = i === 3; c.front.disabled = i === 0;
  });
  put_('b-song', say('song', { name: SONGS[planned()].title })); put_('b-guitar', say('sound', { name: say(tone) }));
  $('b-last').classList.toggle('on', rising()); $('b-last').setAttribute('aria-pressed', rising()); $('b-section').classList.toggle('on', !!show_.ask.section);
  put_('song', heard ? SONGS[heard.song].title : ''); put_('where', whereNow()); put_('next', Object.keys(show_.ask).length ? say('soon') : ''); put_('tip', say('tip'));
}

function update() {
  if (wasPressed('info')) urge(standing());
  PARTS.forEach((part, i) => { if (wasPressed(`front${i + 1}`)) front(part); if (wasPressed(`hush${i + 1}`)) toggle(part); });
  const side = (wasPressed('right') ? 1 : 0) - (wasPressed('left') ? 1 : 0), by = (wasPressed('down') ? 1 : 0) - (wasPressed('up') ? 1 : 0);
  if (side) { chosen = clamp(chosen + side, 0, 3); paint(); tell(say(wanted(show_)[chosen])); }
  if (by) { const part = wanted(show_)[chosen]; shift(part, by); chosen = wanted(show_).indexOf(part); paint(); }
  if (wasPressed('song')) otherSong(); if (wasPressed('guitar')) otherGuitar(); if (wasPressed('section')) nextSection(); if (wasPressed('last')) lastLap();
  if (wasClicked(0)) { const hit_ = pick(Object.values(stacks).map(s => s.g)); if (hit_) front(hit_.object.userData.part); }
}

// The band is fed from here, once per picture: a bar is settled a tenth of a second before its line, and notes go out just before they sound.
function feed(dt) {
  if (pots.done < 1) { pots.step(Math.max(5, dt * 300)); put_('tuning', say('tuningUp', { n: Math.floor(pots.done * 100) })); if (state === 'playing') put_('song', say('tuningUp', { n: Math.floor(pots.done * 100) })); return; }
  put_('tuning', say('tuned'));
  if (!crew) {
    if (state !== 'playing') return;
    // The music has an audio context of its own: it may answer a little later than the clicks of the menus, and in return it doesn't stutter on a busy computer.
    try { hall = new AudioContext({ latencyHint: 'playback' }); } catch { put_('song', say('noSound')); return; }
    crew = createBand(hall, pots.pantry, { guitar: tone }); loud = null; log('info', 'band', { rate: hall.sampleRate, delay: hall.baseLatency });
  }
  const on = state === 'playing' && !_muted, now = hall.currentTime;
  if (on !== loud) { loud = on; crew.volume.gain.cancelScheduledValues(now); crew.volume.gain.setTargetAtTime(on ? 1 : 0, now, 0.03); }
  if (state !== 'playing') { if (nextAt) { crew.stop(); nextAt = 0; bars = []; quietAt = now + 0.25; } if (quietAt && now > quietAt) { quietAt = 0; hall.suspend(); } return; }   // a paused band costs nothing
  if (hall.state !== 'running') { hall.resume(); return; }
  if (nextAt < now - 0.2) nextAt = now + 0.15;                      // the start, or after a long stall
  while (nextAt < now + DECIDE) { const bar = nextBar(show_); crew.play(bar, nextAt); bars.push({ bar, t: nextAt }); nextAt += bar.seconds; }
  const late = crew.pump(now + AHEAD); if (late) { lates += late; log('warn', 'late notes', late); }
  while (bars.length > 1 && bars[1].t <= now) bars.shift();
  if (bars[0] && bars[0].t <= now) {
    if (heard !== bars[0].bar) { const was = heard; heard = bars[0].bar; paint(); if (['song', 'section', 'leader', 'up'].some(k => heard[k] !== was?.[k])) tell(standing()); }
    for (const e of heard.events) { const at = bars[0].t + e.takes[0].at; if (at > seenTo && at <= now && !show_.out.has(e.part)) beat[e.part] = Math.max(beat[e.part], e.takes[0].force); }
  }
  seenTo = now;
}
function draw(dt) {
  document.body.classList.toggle('playing', state === 'playing');
  feed(dt);
  const order = heard?.order ?? show_.order, still = calm();
  order.forEach((part, i) => {
    const s = stacks[part], quiet = show_.out.has(part), near = (a, b, k = 9) => still ? b : THREE.MathUtils.damp(a, b, k, dt), p = s.g.position;
    p.x = near(p.x, placeX(i)); p.y = near(p.y, 0.8 - i * 0.2); p.z = near(p.z, Math.abs(p.x - placeX(i)) > 0.3 ? 1.6 : 0); s.g.rotation.x = near(s.g.rotation.x, quiet ? -0.28 : 0);
    beat[part] *= Math.exp(-dt * 9); const b = quiet ? 0 : beat[part];
    for (const c of s.cones) c.position.z = 0.62 + (still ? 0 : b * 0.12); s.cone.emissiveIntensity = (DARK ? 0.7 : 0.35) * b; s.cone.opacity = quiet ? 0.25 : 1; s.cone.transparent = quiet;
    s.sign.scale.setScalar(near(s.sign.scale.x, i === 0 && !quiet ? 1.7 : 1)); if (!still) s.sign.rotation.y += dt * (i === 0 ? 1.6 : 0.4);
  });
}
