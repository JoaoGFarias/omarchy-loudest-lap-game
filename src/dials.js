// ---- Dials: the map, the places, and for each player place, lap, health and what is left to fire. ----
let mapCard = null;
let mapFit = null;
function drawMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 240;
  const { road } = place_;
  const turn = (x, z) => [(x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2 * 0.72];
  const all = Array.from({ length: 160 }, (_, i) => {
    const p = spot(road, (i / 160) * road.length);
    return [...turn(p.x, p.z), p.y];
  });
  const xs = all.map(p => p[0]);
  const ys = all.map(p => p[1] - p[2] * 0.8);
  const k = Math.min(300 / (Math.max(...xs) - Math.min(...xs)), 200 / (Math.max(...ys) - Math.min(...ys)));
  const ox = 170 - (k * (Math.max(...xs) + Math.min(...xs))) / 2;
  const oy = 120 - (k * (Math.max(...ys) + Math.min(...ys))) / 2;
  mapFit = (x, z, y = 0) => {
    const [a, b] = turn(x, z);
    return [ox + a * k, oy + (b - y * 0.8) * k];
  };
  const ink = canvas.getContext('2d');
  const line = (list, w, color) => {
    ink.strokeStyle = color;
    ink.lineWidth = w;
    ink.lineJoin = 'round';
    ink.lineCap = 'butt';
    ink.beginPath();
    list.forEach((p, i) => {
      ink[i ? 'lineTo' : 'moveTo'](ox + p[0] * k, oy + (p[1] - p[2] * 0.8) * k);
    });
    ink.stroke();
  };
  const ring_ = [...all, all[0], all[1]];
  const runs = [];
  for (const p of ring_)
    if (p[2] > 1.5) {
      if (!runs.open) runs.push((runs.open = []));
      runs.open.push(p);
    } else runs.open = null;
  line(ring_, 17, PALETTE.background);
  line(ring_, 11, css(blendOf(FG, BG, 0.25)));
  for (const raised of runs) {
    line(raised, 19, PALETTE.background);
    line(raised, 11, css(blendOf(FG, DARK ? '#ffffff' : '#000000', 0.3)));
  }
  const a = mapFit(spot(road, 0, -7).x, spot(road, 0, -7).z);
  const b = mapFit(spot(road, 0, 7).x, spot(road, 0, 7).z);
  ink.strokeStyle = PALETTE.accent;
  ink.lineWidth = 6;
  ink.beginPath();
  ink.moveTo(...a);
  ink.lineTo(...b);
  ink.stroke();
  mapCard = canvas;
}

const raceNews = () => {
  const { leader } = heard;
  put_('leads', leader ? `♪ ${say('playing', { song: SONGS[heard.song].title, part: say(leader) })}` : '');
};

// Health and charges of one van, as text and shapes: three filled dots are three charges.
const KEYS_FOR = { front: 'F', rear: 'G', boost: 'H' };
function pack(el, racer) {
  const n = Math.max(0, Math.ceil(racer.health));
  const key = `${n} ${SLOTS.map(s => racer.arms[s].left)}`;
  if (el.said === key && el.childElementCount) return;
  el.said = key;
  if (!el.childElementCount)
    el.innerHTML = `<div class="health"><i></i><b></b></div><div class="arms">${SLOTS.map(s => `<span><u>${seats.length > 1 ? '' : KEYS_FOR[s]}</u> <em></em> <s></s></span>`).join('')}</div>`;
  const bar = el.firstChild;
  bar.firstChild.style.width = `${(100 * n) / racer.full}%`;
  bar.classList.toggle('low', n < racer.full * 0.35);
  bar.lastChild.textContent = `♥ ${n}`;
  SLOTS.forEach((s, k) => {
    const row = el.lastChild.children[k];
    const { kind, left: charges, of } = racer.arms[s];
    row.children[1].textContent = say(`w_${kind}`);
    row.children[2].textContent = '●'.repeat(charges) + '○'.repeat(of - charges);
    row.classList.toggle('empty', !charges);
  });
}

function layDials() {
  const many = seats.length > 1;
  document.body.classList.toggle('many', many);
  document.body.classList.toggle('band', race.racers.length > 1);
  $('d-pack').hidden = !race.arms || many;
  $('d-pack').replaceChildren();
  $('d-pack').said = '';
  $('order').replaceChildren();
}

function dials(going) {
  if (!going) return;
  const racer = me();
  const { van } = racer;
  put_('lap', say('lapOf', { n: Math.min(race.laps, racer.lap + 1), of: race.laps }));
  put_('clock', formatLap(racer.done !== null ? racer.times.at(-1) : racer.lapTime));
  const kmh = String(Math.round(speedOf(van) * 3.6));
  if (kmh !== dials.kmh) {
    dials.kmh = kmh;
    $('kmh').innerHTML = `${kmh} <small>km/h</small>`;
  }
  if (race.racers.length > 1) {
    put_('place', placeText(placeOf(race, racer) + 1, race.racers.length));
    put_('record', '');
    const key = race.order.map(i => `${i}${race.racers[i].down ? 'x' : ''}`).join();
    if (key !== dials.order || !$('order').childElementCount) {
      dials.order = key;
      $('order').replaceChildren(
        ...race.order.map(i => {
          const o = race.racers[i];
          const li = document.createElement('li');
          const s = document.createElement('i');
          s.textContent = TAGS[o.part];
          s.style.color = `var(--${TINT[o.part]})`;
          li.append(s, ` ${nameOf(o).split(' ')[0]}${o.down ? ' ✕' : ''}`);
          li.className = isMe(i) ? 'mine' : '';
          return li;
        }),
      );
    }
  } else {
    put_('place', '');
    put_('record', bestLine(racer.record));
  }
  if (race.arms && seats.length === 1) pack($('d-pack'), racer);
  // How far from the ghost: said anew at each tile, so that it can be read.
  if (racer.at.piece.n !== gapAt) {
    gapAt = racer.at.piece.n;
    const by = race.over ? null : gap(racer);
    put_(
      'gap',
      by === null || Math.abs(by) > 60
        ? ''
        : `${by > 0 ? '+' : '−'}${Math.abs(by).toLocaleString(LANG, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    );
    $('gap').className = by > 0 ? 'off' : 'up';
  }
  const wheel = seats[0].wheel;
  const hint =
    seats.length > 1
      ? ''
      : !running(race)
        ? wheel === 'mouse'
          ? 'kMouse'
          : `s_${style}`
        : racer.times.length < 1 && race.time > 3 && race.time < 14
          ? race.arms
            ? wheel === 'keys'
              ? 'hintArms'
              : ''
            : style === 'turn' && wheel === 'keys'
              ? 'hintBrake'
              : ''
          : '';
  if (hint !== hinted) {
    hinted = hint;
    if (hint) fill($('hint'), hint);
    else $('hint').textContent = '';
  }
  const ink = $('map').getContext('2d');
  ink.clearRect(0, 0, 340, 240);
  ink.drawImage(mapCard, 0, 0);
  const dot = (p, part, size, color) => {
    const [x, y] = mapFit(p.x, p.z, p.y);
    sign(ink, part, x, y, size + 5, PALETTE.background);
    sign(ink, part, x, y, size, color);
  };
  if (ghost_.visible) dot(ghostAt(racer.ghost, racer.lapTime), 'drums', 6, css(blendOf(FG, PALETTE.cyan, 0.4)));
  for (const o of [...race.racers].sort((a, b) => !!isMe(a.i) - !!isMe(b.i)))
    if (!o.down) dot(o.van, o.part, isMe(o.i) ? 12 : 9, PALETTE[TINT[o.part]]);
}
