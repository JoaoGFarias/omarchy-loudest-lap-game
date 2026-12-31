// ---- The pages of the title: lists of things to choose, worked by keys, mouse or gamepad. Each entry is data. ----
// { id, label, value, by(step), act, note, off }: by changes the value, act does something; note explains the one in focus.
const menu = { page: 'home', at: 0, sure: null }, pages = {};
const list_ = () => pages[menu.page]().filter(Boolean);
const choice = (id, label, key, among, name, note, more = {}) => ({ id, label, value: name(setup[key]), note: note?.(setup[key]), by: n => { setup[key] = among[(among.indexOf(setup[key]) + n + among.length) % among.length]; saved.set('setup', setup); more.then?.(); }, ...more });
const vanNote = k => { const v = VANS[k]; return `${say(`va_${k}`)} ${say('vanNumbers', { push: v.push, top: Math.round(v.top * 3.6), grip: v.grip, health: v.health })}`; };
const refresh = () => { round = preview(); reset(); };
const trackItem = () => choice('track', say('optTrack'), 'track', TRACK_IDS, t => say(`t_${t}`), t => sentences([say(`a_${t}`), setup.mode === 'trial' ? bestLine(keptFor(t)) : ''], LANG), { then: refresh });
const driverItem = () => choice('driver', say('driver'), 'driver', Object.keys(DRIVERS), d => `${TAGS[DRIVERS[d].part]} ${DRIVERS[d].called}`, d => `${say(DRIVERS[d].part)}. ${say(`d_${d}`)}`, { then: refresh });
const armItems = () => SLOTS.map(slot => choice(slot, say(slot), slot, KINDS[slot], k => say(`w_${k}`), k => say(`wa_${k}`)));
pages.home = () => { const racing = setup.mode === 'race'; return [
  choice('mode', say('mode'), 'mode', ['race', 'trial'], m => say(`m_${m}`), m => say(`ma_${m}`), { then: refresh }), trackItem(),
  ...(racing ? [driverItem(), choice('van', say('van'), 'van', Object.keys(VANS), v => say(`v_${v}`), vanNote, { then: refresh }), ...armItems(), choice('level', say('level'), 'level', LEVELS, l => say(l), l => say(`la_${l}`), { then: refresh })] : []) ]; };

function buildMenu() { $('menu').addEventListener('focusin', event => { const at = Number(event.target.closest('.item')?.dataset.at); if (Number.isInteger(at) && at !== menu.at) { menu.at = at; menu.sure = null; markItem(); } }); openPage('home'); }
function openPage(id, at = 0) { menu.page = id; menu.at = at; menu.sure = null; paintMenu(); }
function paintMenu() {
  const list = list_(), inside = $('menu').contains(document.activeElement), part = document.activeElement?.dataset?.part ?? 'main'; menu.at = clamp(menu.at, 0, list.length - 1);
  $('menu').replaceChildren(...list.map((item, i) => {
    const row = document.createElement('div'); row.className = 'item'; row.dataset.at = i; row.dataset.id = item.id;
    const button = (text, name, act, kind) => { const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-label', name); b.dataset.part = kind; b.disabled = !!item.off; b.onclick = event => { hold(event); menu.at = i; act(); }; return b; };
    if (item.by) { const label = document.createElement('span'); label.textContent = item.label; const name = `${item.label}: ${item.value}`; row.append(label, button('‹', `${name}. ${say('previous')}`, () => turnItem(item, -1), 'less'), button(item.value, `${name}. ${item.note ?? ''}`, () => turnItem(item, 1), 'main'), button('›', `${name}. ${say('next')}`, () => turnItem(item, 1), 'more')); }
    else { const b = button(item.label, [item.label, item.value, item.note].filter(Boolean).join('. '), () => doItem(item), 'main'); if (item.value) { const s = document.createElement('small'); s.textContent = ` ${item.value}`; b.append(s); } row.append(b); }
    return row; }));
  $('page-name').hidden = menu.page === 'home'; $('goal').hidden = menu.page !== 'home'; $('begin').hidden = menu.page !== 'home'; if (menu.page !== 'home') put_('page-name', pages[menu.page].title?.() ?? say(`page_${menu.page}`)); markItem(); if (inside) ($('menu').children[menu.at]?.querySelector(`[data-part=${part}]`) ?? $('menu').children[menu.at]?.querySelector('[data-part=main]'))?.focus({ preventScroll: false });
}
function markItem() { const list = list_(); [...$('menu').children].forEach((row, i) => row.classList.toggle('on', i === menu.at)); put_('note', list[menu.at]?.note ?? ''); }
const turnItem = (item, n) => { item.by(n); sound(520, 0.05, 'triangle', 620, 0.1); paintMenu(); };
// What can't be undone takes a second press.
function doItem(item) { if (item.off) return; if (item.sure && menu.sure !== item.id) { menu.sure = item.id; put_('note', item.sure); urge(item.sure); return; } menu.sure = null; sound(620, 0.07, 'triangle', 880, 0.12); item.act(); if (state === 'title') paintMenu(); }
const press = () => { if (pages[menu.page].press) pages[menu.page].press(); else go(); };
const focusItem = at => { menu.at = at; menu.sure = null; markItem(); $('menu').children[at]?.querySelector('[data-part=main]')?.focus(); };
const stepTrack = n => { setup.track = TRACK_IDS[(TRACK_IDS.indexOf(setup.track) + n + TRACK_IDS.length) % TRACK_IDS.length]; saved.set('setup', setup); };

function screenInput(key) {
  const has = action => ACTIONS[action].includes(key);
  if (state === 'title') {
    const list = list_(), by = has('left') ? -1 : has('right') ? 1 : 0, to = has('up') ? -1 : has('down') ? 1 : 0, chosen = $('menu').contains(document.activeElement);
    if (to) { focusItem(chosen ? (menu.at + to + list.length) % list.length : to > 0 ? 0 : list.length - 1); return true; }
    if (by) { if (!chosen) focusItem(menu.at); const item = list[menu.at]; if (item.by) { turnItem(item, by); $('menu').children[menu.at].querySelector('[data-part=main]').focus(); } return true; }
    if (menu.page !== 'home' && (key === 'Escape' || key === 't' || key === 'Backspace')) { openPage(pages[menu.page].back ?? 'home'); return true; }
    if (has('action')) { wheel0 = 'keys'; press(); return true; } return false;
  }
  if (key === 't') { toTitle(); return true; } if (key === 'n' && !$('other').hidden) { $('other').click(); return true; } if (has('action')) { onwards(); return true; } return false;
}
function pausedInput(key) { if (key === 't') toTitle(); if (key === 'n') startRound(); }
