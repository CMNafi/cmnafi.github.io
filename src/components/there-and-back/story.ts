/**
 * Every word and every number on the page, for both match days. This is the file to edit.
 *
 * Real: the scores, the balls, the dates and the matches (src/data/season-film.json).
 * Worked out: sunrise and sunset in Land O' Lakes, from the date (see clock.ts).
 * Drawn: the garage, the road, the ground, the people, and where each ball went.
 */
export type DayId = 'june' | 'august';
export type SceneId = 'home' | 'drive' | 'ground' | 'back' | 'away';

export interface SceneWords {
  id: SceneId;
  title: string;
  text: string[];
  link?: { href: string; text: string };
  /** Subtitles: seconds after the scene starts, or 'at 100' for the ball that takes the score there. */
  lines: [when: number | `at ${number}`, text: string][];
  /** What the picture shows, for people who cannot see it. */
  picture: string;
}

export interface Day {
  id: DayId;
  /** The date as it is written on the page, and as the clock reads it. */
  name: string; date: string; iso: string;
  match: string; team?: string;
  runs: number; balls: number; notOut: boolean;
  /** Fours and sixes, if somebody counted them. */
  split?: { fours: number; sixes: number; source: string };
  /** The shirt on the wall: body, shoulders and collar. */
  shirt: { body: string; shoulders: string; collar: string; line: string };
  scenes: SceneWords[];
}

/** One lamp on the rope for every run of the best score. */
export const LAMPS = 114;

/** What goes in the bag, in the order it goes in. It comes out the other way round. */
export const THINGS = ['Bat', 'Pads', 'Gloves', 'Helmet', 'Shirt', 'Shoes', 'Water'] as const;

/** Short names of the five scenes, for the path along the bottom. */
export const SCENES: { id: SceneId; hash: string; name: string }[] = [
  { id: 'home', hash: 'home', name: 'Home' },
  { id: 'drive', hash: 'drive', name: 'The drive' },
  { id: 'ground', hash: 'ground', name: 'The ground' },
  { id: 'back', hash: 'heading-home', name: 'Heading home' },
  { id: 'away', hash: 'back-in-place', name: 'Back in place' }
];

export const meta = {
  title: 'There and Back',
  description: 'My two hundreds of 2026, from packing the bag to putting everything back on the wall. Two short films you can play, look around in, and save as video.'
};

export const intro = {
  title: 'There and back',
  text: [
    'I made two hundreds in 2026. The scorecard keeps the middle of those two days.',
    'This is the rest of it: the bag, the road, the ground, the same road home, and putting everything back where it goes.'
  ],
  start: { june: 'June 21, 114 not out', august: 'August 23, 113' },
  note: 'About a minute each. The scores, the dates and the sun are real. The garage, the road and the ground are drawn.'
};

export const days: Record<DayId, Day> = {
  june: {
    id: 'june', name: 'June 21', date: 'June 21, 2026', iso: '2026-06-21',
    match: 'Friendship T20', runs: 114, balls: 53, notOut: true,
    shirt: { body: '#1b3a80', shoulders: '#ffcf31', collar: '#e8152f', line: '#2d55ab' },
    scenes: [
      {
        id: 'home', title: 'Seven things',
        text: [
          'Bat, pads, gloves, helmet, shirt, shoes, water. Each one leaves its outline on the board, so I can see what is still missing.',
          'When the board is empty, I can go.'
        ],
        lines: [[0.3, 'Sunday, June 21.'], [2.7, 'Seven things go in the bag.'], [8.5, 'The board is empty. I can go.']],
        picture: 'Before sunrise, a garage door opens. Seven pieces of cricket kit hop off the wall and into a bag, and each leaves its outline behind.'
      },
      {
        id: 'drive', title: 'Into the sun',
        text: [
          'It came up at 6:34 that morning. June 21 is the longest day of the year.',
          'My best in 2025 was 86. That number stays at home. Everybody starts at 0.'
        ],
        lines: [[0.4, 'The longest day of the year.'], [4.2, 'Everybody starts at 0.']],
        picture: 'A white car drives east on a country road with the sun coming up ahead of it.'
      },
      {
        id: 'ground', title: '114 not out',
        text: [
          'Fifty-three balls, in the Friendship T20. There is one lamp on the rope for every run.',
          'The star in 114* means not out. I was still there at the end.'
        ],
        link: { href: '/play/cricket/#season-2026', text: 'My season scorebook' },
        lines: [[0.4, 'One lamp on the rope for every run.'], ['at 1', 'Fifty-three balls.'], ['at 87', 'Past 86, my best the year before.'], ['at 100', 'A hundred.'], ['at 114', '114, and not out.']],
        picture: 'A cricket ground from above. Lamps on the boundary rope come on one by one, a light for every run, until the ring of 114 is closed. The batter raises the bat.'
      },
      {
        id: 'back', title: 'The same road',
        text: [
          'The sun went down at 8:30. The bag weighs the same as it did in the morning.',
          'There is no scoreboard on this road.'
        ],
        lines: [[0.4, 'The same road, the other way.'], [4.2, 'The bag weighs the same.']],
        picture: 'The same road in the other direction. The car drives into the sunset, and the windows of the houses come on.'
      },
      {
        id: 'away', title: 'Everything goes back',
        text: [
          'Seven things, seven outlines. Then the score goes in the book.',
          'At twelve I went to school in Rangpur. At first, the school set my routine. Eventually, it became mine.'
        ],
        link: { href: '/story/#rangpur-discipline', text: 'Rangpur, where I learned it' },
        lines: [[0.3, 'Home again.'], [2.3, 'Seven things, seven outlines.'], [7.9, 'The score goes in the book.'], [11.2, 'The next one starts at 0.']],
        picture: 'Night. The seven things fly back to their outlines on the wall. A pen writes 114 not out in the scorebook, the light goes off and the garage door comes down.'
      }
    ]
  },
  august: {
    id: 'august', name: 'August 23', date: 'August 23, 2026', iso: '2026-08-23',
    match: 'Titan Cup XIII', team: 'Bengal Tigers', runs: 113, balls: 42, notOut: false,
    split: { fours: 6, sixes: 11, source: 'by my own count' },
    shirt: { body: '#0f8f93', shoulders: '#d9213b', collar: '#f2b632', line: '#3db3b2' },
    scenes: [
      {
        id: 'home', title: 'The same seven things',
        text: [
          'Nine weeks later, another Sunday. The board is the same, and so is the order.',
          'The 114 is in the book. It does not count for anything today.'
        ],
        lines: [[0.3, 'Sunday, August 23.'], [2.7, 'The same seven things.'], [8.5, 'The 114 stays in the book.']],
        picture: 'Before sunrise, the same garage door opens. The same seven things go into the bag, with a teal shirt this time.'
      },
      {
        id: 'drive', title: 'The sun is later now',
        text: [
          'It came up at 7:04, half an hour later than in June. The road has not changed.',
          'Nothing on it tells you what kind of day it will be.'
        ],
        lines: [[0.4, 'The sun is half an hour later now.'], [4.2, 'Everybody starts at 0. Again.']],
        picture: 'The white car drives east on the same road, into a later sunrise.'
      },
      {
        id: 'ground', title: '113 off 42',
        text: [
          'Titan Cup XIII, for Bengal Tigers. One run fewer than in June, and eleven fewer balls.',
          'By my own count there were 6 fours and 11 sixes. No star this time, and one lamp on the rope stays dark.'
        ],
        link: { href: '/play/cricket/#season-2026', text: 'My season scorebook' },
        lines: [[0.4, 'The same 114 lamps.'], ['at 1', 'Forty-two balls.'], ['at 100', 'A hundred again.'], ['at 113', '113. One lamp stays dark.']],
        picture: 'The same ground. This time the lamps come on in jumps, four and six at once, and 113 of the 114 are lit at the end.'
      },
      {
        id: 'back', title: 'The evening comes sooner',
        text: [
          'Sunset was at 8:01. That is 29 minutes sooner than on the longest day.',
          'The bag still weighs the same.'
        ],
        lines: [[0.4, 'The same road, the other way.'], [4.2, 'There is no scoreboard on it.']],
        picture: 'The car drives home into the sunset, with its lights on sooner than in June.'
      },
      {
        id: 'away', title: 'Back on the wall',
        text: [
          'Seven things, seven outlines. In the book, 113 goes under 114.',
          'Most of what I learned at school in Rangpur was ordinary: keep to a routine, and keep turning up when it stops being interesting. I still lean on that.'
        ],
        link: { href: '/story/#rangpur-discipline', text: 'Rangpur, where I learned it' },
        lines: [[0.3, 'Home again.'], [2.3, 'Seven things, seven outlines.'], [7.9, '113 goes under 114.'], [11.2, 'The next one starts at 0.']],
        picture: 'Night. Everything returns to its outline. In the scorebook a pen writes 113 under the line that says 114 not out. The light goes off and the door comes down.'
      }
    ]
  }
};

/** The score the way a scorer writes it, with the balls in brackets. */
export const written = (day: Day, runs = day.runs, balls = day.balls) => `${runs}${day.notOut && runs === day.runs ? '*' : ''} (${balls})`;

/** Buttons and short messages. */
export const shell = {
  play: 'Play', pause: 'Pause', again: 'Again', back: 'Scene before', next: 'Next scene', other: 'The other day', finish: 'Side by side',
  sound: 'Sound', simple: 'Simple view', full: '3D view', video: 'Save as video',
  loading: 'Loading the 3D scenes.', drag: 'Drag to look around',
  noThree: 'This device cannot show the 3D scenes, so here are still pictures.', noSound: 'This browser could not make the sound.',
  slow: 'Running slowly? Simple view may suit this device better.'
};

/** The part under the film. */
export const ending = {
  title: 'Two Sundays',
  text: 'June 21 and August 23, side by side. The scores are from my season scorebook. The last line is the same both times.',
  rows: { score: 'Runs', balls: 'Balls', rate: 'Runs for every 100 balls', match: 'Match', rise: 'Sunrise', set: 'Sunset', lamps: 'Lamps lit', things: 'Things to put back' },
  honest: [
    { title: 'From my scorebook', items: ['Both scores, the balls, the dates and the matches.', 'My best in 2025, which was 86.', 'The 6 fours and 11 sixes in August are my own count.'] },
    { title: 'Worked out', items: ['Sunrise and sunset in Land O’ Lakes on both dates. The light in the film follows them.', 'The scorebook has no start times, so the hours in between are a guess.'] },
    { title: 'Drawn', items: ['The garage and the board on its wall, the road, the ground, and the people, me included.', 'Where each ball went, and the order of the runs. For June the scorebook only has the total, so the score climbs evenly.'] }
  ],
  video: { title: 'Save it as a video', text: 'Pick a day and a shape. The video is made in your browser, so nothing is uploaded.' },
  onward: { text: 'The rest of the season, and two more things I drew like this.', links: [{ href: '/play/cricket/#season-2026', text: 'My season scorebook' }, { href: '/play/cricket-stories/', text: 'Five match days' }, { href: '/play/f1-data/', text: 'Where does F1 data go?' }, { href: '/explore/', text: 'One lap through this site' }] }
};

/** The window that makes the video, and the words that are drawn into it. */
export const video = {
  title: 'Save as video', day: 'Day', shape: 'Shape', sound: 'Sound', make: 'Make the video', stop: 'Stop', close: 'Close', save: 'Save the video', share: 'Share', another: 'Make another',
  shapes: [{ id: 'tall', name: 'Tall', hint: 'Stories, Reels, Shorts' }, { id: 'square', name: 'Square', hint: 'Feeds' }, { id: 'wide', name: 'Wide', hint: 'YouTube, a TV' }],
  note: 'It is made on your own device and nothing is uploaded. Keep this page open until it is done.',
  working: 'Making the video', live: 'This browser can only record while the film plays, so this takes as long as the film.', sounding: 'Making the sound', done: 'Done.', failed: 'The video did not work in this browser. A recent Chrome, Edge or Safari should manage it.', stopped: 'Stopped.',
  silent: 'This browser cannot put sound in the video, so it is silent.', address: 'cmnafi.com/play/there-and-back'
} as const;
