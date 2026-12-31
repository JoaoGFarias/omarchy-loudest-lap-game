// Openings of well-known rock songs, written from memory on 2026-12-30 as semitones above the first note and steps of a sixteenth.
// Only what is needed to notice a likeness. No song of ours may contain one of these.
const riff = (up, long) => {
  let at = 0;
  return up.map((note, i) => {
    const n = { note, at };
    at += long[i % long.length];
    return n;
  });
};

export const FAMOUS = {
  'Smoke on the Water': riff([0, 3, 5, 0, 3, 6, 5, 0, 3, 5, 3, 0], [4, 4, 6, 4, 4, 2, 8, 4, 4, 6, 4, 10]),
  'Iron Man': riff([0, 3, 3, 5, 5, 8, 7, 8, 7, 8, 7, 3, 3, 5, 5], [8, 4, 4, 4, 8, 2, 2, 2, 2, 2, 2, 4, 4, 4, 8]),
  'Paranoid (chug)': riff([0, 0, 0, 0, 0, 0, 0, 0, 10, 10, 10, 10, 3, 5, 3, 5], [2]),
  'Whole Lotta Love': riff([0, 3, 0, 3, 5, 5, 5, 5], [2, 1, 2, 1, 2, 2, 2, 2]),
  'Sunshine of Your Love': riff([0, 0, -2, 0, -5, -6, -7, -12, -9, -12], [2, 2, 2, 4, 4, 4, 4, 2, 4, 4]),
  'Day Tripper': riff([0, 3, 4, 7, 10, 7, 12, 14, 10, 7, 12], [4, 2, 2, 2, 4, 2, 2, 2, 2, 2, 2]),
  'Satisfaction': riff([0, 0, 0, 2, 3, 3, 3, 2, 2, 0], [4, 6, 2, 2, 6, 2, 2, 2, 2, 4]),
  'Seven Nation Army': riff([0, 0, 3, 0, -2, -4, -5], [6, 2, 3, 3, 2, 8, 8]),
  'Back in Black': riff([0, -2, -2, -2, -7, -7, -7], [4, 1, 1, 2, 1, 1, 2]),
  'Highway to Hell': riff([0, 0, 0, 5, 5, 5, 5, 5, 5], [2, 2, 4, 2, 2, 4, 2, 2, 4]),
  'Smells Like Teen Spirit': riff([0, 0, 0, 5, 5, 5, 3, 3, 3, 8, 8, 8], [3, 1, 4, 3, 1, 4]),
  'Enter Sandman': riff([0, 7, 10, 6, 5, 0], [2, 2, 4, 4, 2, 2]),
  'Master of Puppets': riff([0, 12, 0, 0, 11, 0, 0, 10, 0, 9, 8, 7], [1]),
  'Crazy Train': riff([0, 0, 7, 0, 8, 0, 7, 0, 5, 3, 2, 3, 5, 3, 2, -2], [2]),
  'Heartbreaker': riff([0, 3, 5, 6, 7, 5, 3, 0], [2]),
  'Kashmir': riff([0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3], [2]),
  'Black Dog': riff([0, 1, 2, 5, 0, 3, 0, -2, 0], [2]),
  'Peter Gunn': riff([0, 0, 2, 0, 3, 0, 5, 4], [2]),
  'Born to Be Wild': riff([0, 0, 0, 10, 0, 9, 0, 0], [2, 2, 2, 2, 2, 2]),
  'Bad to the Bone': riff([0, 0, 5, 0, 3, 0], [3, 1, 2, 2, 2, 6]),
  'You Really Got Me': riff([0, 2, 2, 0, 2], [2, 4, 2, 2, 6]),
  'Beat It': riff([0, 3, 0, -2, 0, 3, 5, 5, 3, 0], [2]),
  'Ace of Spades': riff([0, 0, 0, 0, 3, 0, 5, 0, 6, 5, 3], [2]),
  'Breaking the Law': riff([0, 2, 3, 0, 2, 3, 0, 2, 3, 2, 0, -4], [2]),
  'Eye of the Tiger': riff([0, 0, -2, 0, 0, -2, 0, 0, -2, -4], [4, 2, 2, 4, 2, 2, 4, 2, 2, 8]),
  'The Final Countdown': riff([0, -2, 0, -5, 1, 0, 1, 0, -2], [1, 1, 4, 10, 1, 1, 2, 2, 10]),
  'Another One Bites the Dust': riff([0, 0, 0, 0, 0, 0, 3, 0, 5], [4, 4, 6, 2, 2, 2, 2, 1, 4]),
  'Billie Jean': riff([0, -5, -2, 0, -2, -5, -7, -5], [2]),
  'Hysteria': riff([0, 0, 0, 12, 0, 10, 0, 0, 0, 11, 0, 7], [1]),
  'Symphony of Destruction': riff([0, 0, 1, 0, 0, 1, 0], [2, 2, 4, 2, 2, 4, 4]),
  'Walk This Way': riff([0, 1, 2, 7, 0, 1, 2, 5], [1, 1, 2, 2, 1, 1, 2, 2]),
  'La Grange': riff([0, 0, 0, 3, 5, 0, 0, 3, 0], [2, 1, 2, 1, 3, 2, 1, 2, 1]),
  'Rock You Like a Hurricane': riff([0, 0, 3, 3, 8, 8, 10, 10], [6, 2, 6, 2, 6, 2, 6, 2]),
  'Highway Star': riff([0, 0, 0, 0, 3, 3, 5, 5], [2]),
  'Sweet Child o Mine': riff([0, 12, 7, 5, 17, 7, 16, 7], [2]),
  'Come as You Are': riff([0, 0, 1, 2, 5, 2, 5, 2, 2, 1, 0], [2]),
  'Money for Nothing': riff([0, 0, 3, 0, 5, 3, 0, -2], [2, 1, 1, 2, 2, 2, 2, 4]),
  'Thunderstruck': riff([0, 12, 0, 9, 0, 11, 0, 8], [1]),
  'Message in a Bottle': riff([0, 7, 14, -4, 3, 10, -2, 5, 12, -7, 0, 7], [2]),
  'Layla': riff([0, 3, 5, 8, 5, 3, 5, 0], [1, 1, 1, 2, 1, 1, 3, 6]),
  'Sweet Home Alabama': riff([0, 0, 12, 7, -2, -2, 10, 5], [2]),
  'Run to the Hills': riff([0, 0, 2, 3, 2, 0, -2, -4], [2]),
};
