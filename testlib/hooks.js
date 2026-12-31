window.T = { get state() { return state; }, get mode() { return mode; }, get race() { return race; }, get track() { return track; }, get style() { return style; }, get wheel() { return wheel; }, get show() { return show_; }, get heard() { return heard; }, get crew() { return crew; }, get late() { return lates; }, get audio() { return hall; }, get tone() { return tone; }, pots, showScreen: show, calm, name: NAME, words: WORDS[LANG], camera, renderer, place: () => place_, spot, openCellar,
  // Hears of everything that happens in the race; returns how to stop.
  onEvent(f) { const was = happen; happen = e => { f(e); was(e); }; return () => { happen = was; }; },
  // A driver takes the wheel; ahead() lets it drive on at once until so many metres from the start.
  auto(how) { const bot = newDriver(race.road, race.van, how), was = hands; T.free = () => { hands = was; }; hands = () => race ? think(bot, race, 1 / 120) : { gas: 0, steer: 0 }; hands.right = false; },
  ahead(way) { race.count = 0; race.clicks = 0; countdown(0); for (let i = 0; i < 40000 && race.way < way && !race.over; i++) { tick(race, hands(), 1 / 120); conduct(show_, race); for (const e of race.events.splice(0)) happen(e); } eye = null; },
  end() { this.auto({}); this.ahead(1e9); finishRace(); } };
