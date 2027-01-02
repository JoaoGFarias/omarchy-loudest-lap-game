window.T = {
  get state() {
    return state;
  },
  get race() {
    return race;
  },
  get me() {
    return seats[0].me;
  },
  get seats() {
    return seats;
  },
  get setup() {
    return setup;
  },
  get menu() {
    return menu;
  },
  get round() {
    return round;
  },
  get style() {
    return style;
  },
  get wheel() {
    return seats[0].wheel;
  },
  get vans() {
    return vans;
  },
  // The last moment: what it shows, and the seconds since it began. nearlyWon: a tour with one race to go.
  get ended() {
    return ended;
  },
  get since() {
    return sinceEnd();
  },
  nearlyWon() {
    tour.places = STOPS.map((_, i) => (i < STOPS.length - 1 ? [0, 0, null, null, null] : [0, 1, null, null, null]));
    leg = nextRace(tour);
  },
  get tour() {
    return tour;
  },
  go,
  openPage,
  startRound,
  refresh,
  get show() {
    return show_;
  },
  get heard() {
    return heard;
  },
  get crew() {
    return crew;
  },
  get late() {
    return lates;
  },
  get audio() {
    return hall;
  },
  pots,
  showScreen: show,
  calm,
  comfort,
  name: NAME,
  words: WORDS[LANG],
  camera,
  renderer,
  place: () => place_,
  spot,
  openCellar,
  // Hears of everything that happens in the race; returns how to stop.
  onEvent(f) {
    const was = happen;
    happen = e => {
      f(e);
      was(e);
    };
    return () => {
      happen = was;
    };
  },
  // A driver takes the wheel; ahead() lets it drive on at once until so many metres from the start.
  auto(how) {
    const was = handsOf;
    const bots = seats.map(s => newDriver(race.road, s.me.van, { fights: false, ...how }));
    T.free = () => {
      handsOf = was;
    };
    handsOf = seat => think(bots[seat.n], seat.me, 1 / 120, race);
  },
  ahead(way) {
    race.count = 0;
    race.clicks = 0;
    countdown(0);
    for (let i = 0; i < 60000 && seats[0].me.way < way && !race.over; i++)
      stepRace(
        race.racers.map(r => {
          const s = isMe(r.i);
          return s && r.done === null ? handsOf(s) : null;
        }),
      );
    for (const s of seats) s.eye = null;
  },
  end() {
    this.auto({});
    this.ahead(1e9);
    finishRace();
  },
};
