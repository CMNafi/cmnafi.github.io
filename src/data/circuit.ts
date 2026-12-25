/**
 * The Circuit: every word on /explore/, and where each stop sits on the lap. Edit here.
 *
 * It runs parallel to "Where Does F1 Data Go?". That page follows one locked tyre through five rooms,
 * and each room says it in its own language. This one follows me: nine corners, eight stops, and a red
 * ribbon that finds a new job at each of them. Every choice at a stop has the same two lines, `raw` as
 * the room would say it, and `plain` as I would.
 *
 * House rules: first person, plain verbs, no exclamation points, no em dashes, and only facts from
 * STORY.md, the story chapters or a published note. Distances are metres from the start line.
 */

export interface Choice {
  /** The button. */
  label: string;
  /** Who is talking, if it is not the same all through the stop. */
  who?: string;
  raw: string;
  plain: string;
  link: [text: string, href: string];
}

export interface Stop {
  id: 'story' | 'ideas' | 'play' | 'notes' | 'garage' | 'cricket' | 'films' | 'connect';
  /** The page this stop opens, and its name in the menus. */
  name: string;
  path: string;
  /** Where the car waits. */
  s: number;
  title: string;
  text: string;
  /** What the ribbon is doing here. */
  ribbon: string;
  /** What the first subtitle says, before anything has been chosen. Stops without one start on their first choice. */
  before?: { raw: string; plain: string };
  who: string;
  pick: string;
  choices: Choice[];
  open: string;
  more: [text: string, href: string][];
  /** For people who cannot see the 3D view. */
  scene: string;
}

export interface Chapter {
  /** Same number as the corner in f1-data/sim/track.ts. */
  number: number;
  name: string;
  when: string;
  text: string;
  /** Chapter on /story/. */
  slug: string;
}

export const meta = {
  title: 'The Circuit',
  short: 'The map',
  description: 'One lap through my story. Nine corners named after the places that taught me something, eight stops for the rest of this site, and a red ribbon that joins them up.'
};

export const intro = {
  title: 'The circuit',
  text: [
    'This site is one lap. The nine corners are named after the places that taught me something. The eight stops are what I write, build, play and watch.',
    'A red ribbon runs all the way round. It starts as the bookmark in a book, and at every stop it finds a new job. So did I.'
  ],
  start: 'Follow the ribbon',
  race: 'Race the lap',
  scene: 'A racing circuit at night, seen from above. Eight places stand beside it, joined by one red ribbon.'
};

/** What the page says in each corner, while the car drives from one stop to the next. */
export const chapters: Chapter[] = [
  { number: 1, name: 'Dinajpur', when: 'Where it starts', slug: 'dinajpur-foundation', text: 'A house where reading was the answer to boredom. It’s the one chapter where I wasn’t new to anything.' },
  { number: 2, name: 'Rangpur', when: 'Age 12', slug: 'rangpur-discipline', text: 'The rules were written down. How the place actually worked was not.' },
  { number: 3, name: 'Changshu', when: 'Age 16', slug: 'changshu-uwc', text: 'Classmates from more than a hundred countries. The fastest way across was curiosity plus honesty.' },
  { number: 4, name: 'Decorah', when: '2018 to 2022', slug: 'decorah-luther', text: 'I applied to Blackstone. The interview invitation said BlackRock. I read the name three times. I got the job.' },
  { number: 5, name: 'Rochester', when: '2021', slug: 'rochester-mayo', text: 'At Mayo Clinic I learned that messy, real-world data isn’t an obstacle to the job. It is the job.' },
  { number: 6, name: 'SkyBridge', when: '2021 to 2022', slug: 'skybridge', text: 'I had plenty of people to ask for advice. It hadn’t occurred to me to wonder who they asked.' },
  { number: 7, name: 'BlackRock', when: '2022 to 2023', slug: 'blackrock', text: 'A trillion dollars is a spreadsheet problem, a risk problem and a storytelling problem, all at once.' },
  { number: 8, name: 'Dasseti', when: '2023 to now', slug: 'dasseti', text: 'Two groups who both know exactly what they mean and rarely mean the same thing. I sit between them.' },
  { number: 9, name: 'Land O’ Lakes', when: 'Now', slug: 'new-york-now', text: 'The rest of my time goes to three things that turn out to be the same habit.' }
];
const chapter = (number: number, text = 'Read this chapter'): [string, string] => [text, `/story/#${chapters[number - 1].slug}`];

export const stops: Stop[] = [
  {
    id: 'story', name: 'My Story', path: '/story/', s: 330,
    title: 'It starts with a book',
    text: 'In Dinajpur, if you were restless, you found a book. At twelve I left for a military school 66 kilometres away, and I have been learning new rooms ever since. The car is number 66 for that first trip.',
    ribbon: 'Here, a bookmark',
    who: 'The book', pick: 'Turn to a chapter',
    choices: [
      { label: 'Dinajpur', raw: 'DINAJPUR  0 KM', plain: 'If you had finished the book, you found another one.', link: chapter(1) },
      { label: 'Rangpur', raw: 'RANGPUR  66 KM', plain: 'At twelve, it might as well have been another country.', link: chapter(2) },
      { label: 'Changshu', raw: 'UNITED WORLD COLLEGE  2016', plain: 'I didn’t speak the language. Neither did a lot of my classmates.', link: chapter(3) },
      { label: 'Decorah', raw: 'POPULATION  ABOUT 8,000', plain: 'Winter there teaches patience.', link: chapter(4) },
      { label: 'Rochester', raw: 'RADIOLOGY INFORMATICS LAB  2021', plain: 'Reliability beats cleverness.', link: chapter(5) },
      { label: 'SkyBridge', raw: 'REMOTE  2021 TO 2022', plain: 'Who do you call when everyone calls you?', link: chapter(6) },
      { label: 'BlackRock', raw: 'DATA AND AI TEAM  2022 TO 2023', plain: 'The best financial infrastructure isn’t impressive. It’s dependable.', link: chapter(7) },
      { label: 'Dasseti', raw: 'SOLUTIONS ENGINEER  2023 TO NOW', plain: 'I’m not a software engineer, and that distinction is the whole job.', link: chapter(8) },
      { label: 'Land O’ Lakes', raw: '28.21 N  82.46 W', plain: 'Numbers into stories, problems into tools, matches into memory.', link: chapter(9) }
    ],
    open: 'Open My Story', more: [['Animated story', '/journey/'], ['Work and education', '/story/#record']],
    scene: 'A giant open book stands beside the road at night, with a red ribbon hanging from its spine. A green road sign says Rangpur, 66 kilometres.'
  },
  {
    id: 'ideas', name: 'Idea Map', path: '/atlas/', s: 1112,
    title: 'One book led to another',
    text: 'At school in Changshu you carried several subjects at once and were expected to connect them. I still read that way. Every light up there is a note I wrote or a tool I built, and every line is a reason to go from one to the next.',
    ribbon: 'Here, a link between ideas',
    who: 'The map', pick: 'Follow one thread',
    // The page fills in `raw` and `link` from the real graph, in the same order as its tracks.
    choices: [
      { label: 'Capital', raw: '', plain: 'From the people who manage the money to the forms they have to file.', link: ['', ''] },
      { label: 'Sports', raw: '', plain: 'From who owns the team to where I would put the fielders.', link: ['', ''] },
      { label: 'Venture', raw: '', plain: 'From an odd new product to who ends up owning it.', link: ['', ''] },
      { label: 'Markets', raw: '', plain: 'From what a company says to what people bet on it.', link: ['', ''] },
      { label: 'Founders', raw: '', plain: 'From one founder’s habits to the things we all use every day.', link: ['', ''] },
      { label: 'Meaning', raw: '', plain: 'From why I read at all to what I want to learn next.', link: ['', ''] }
    ],
    open: 'Open the Idea Map', more: [['My work', '/atlas/#professional'], ['Reading', '/journey/#scene-books'], ['The whole site', '/fab/']],
    scene: 'Dozens of lights hang in the night sky above the road, joined by thin lines. A red ribbon climbs from the roadside and threads through some of them.'
  },
  {
    id: 'play', name: 'Play', path: '/play/', s: 1700,
    title: 'A puff of smoke at turn five',
    text: 'I follow Formula 1 closely enough to turn my website into a circuit. When a tyre locks up on TV, I want to know how the news travels. So I took this one and followed it through five rooms.',
    ribbon: 'Here, the line on the chart',
    who: 'The big screen', pick: 'On the big screen',
    choices: [
      // `raw` shows the simulated wheel speeds from the F1 page.
      { label: 'F1 data', who: 'The car', raw: '', plain: 'One wheel has almost stopped. The other three have not.', link: ['Follow this locked tyre', '/play/f1-data/'] },
      { label: 'Race Center', raw: 'NEXT RACE  CALENDAR  STANDINGS', plain: 'Where I follow the season.', link: ['Open the Race Center', '/play/f1/'] },
      { label: 'FPL', raw: 'SQUAD  CAPTAIN  POINTS', plain: 'A weekly record of the football decisions I have to live with.', link: ['See my FPL season', '/play/fpl/'] },
      { label: 'World Cup', raw: '48 TEAMS  104 MATCHES', plain: 'Every team from 2026, and a bracket to fill in.', link: ['Open the World Cup corner', '/world-cup-2026/'] },
      { label: 'Predictions', raw: 'PODIUM  WINNER', plain: 'Make a call before the start, then come back and face it.', link: ['Make a prediction', '/play/predict/'] }
    ],
    open: 'Open Play', more: [],
    scene: 'The car has locked its front left tyre at the end of the longest straight, and smoke trails from it. A giant screen beside the road shows the same moment as a line on a chart.'
  },
  {
    id: 'notes', name: 'Field Notes', path: '/field-notes/', s: 2122,
    title: 'The book my mentor recommended',
    text: 'At SkyBridge I was an intern with plenty of people to ask. That book made me wonder who leaders ask. At BlackRock the numbers got much bigger, and I was still looking for the story in them. These are the ones I wrote down.',
    ribbon: 'Here, keeping my place',
    who: 'The shelf', pick: 'Take one off the shelf',
    choices: [
      { label: 'Good to Great', raw: 'GOOD TO GREAT  JIM COLLINS', plain: 'The best leaders are not always the loudest people in the room.', link: ['Read this note', '/field-notes/good-to-great/'] },
      { label: 'BlackRock', raw: 'BLACKSTONE  BLACKROCK', plain: 'I applied to one and interviewed at the other. It’s a common mistake.', link: ['Read this note', '/field-notes/blackstone-vs-blackrock/'] },
      { label: 'Uber', raw: '$32.8 BILLION  ACCUMULATED DEFICIT', plain: 'Every dollar Uber had ever lost, less every dollar it had ever earned.', link: ['Read this note', '/field-notes/uber-the-32-billion-hole/'] },
      { label: 'Form ADV', raw: '56,000+ ADVISERS  ONE FORM', plain: 'They all fill in the same paperwork. I wanted to see what it adds up to.', link: ['Read this note', '/field-notes/adv-universe/'] },
      { label: 'GameStop', raw: '$55.5 BILLION  BID FOR EBAY', plain: 'The smaller company made an offer for the bigger one.', link: ['Read this note', '/field-notes/gamestop-bid-for-ebay/'] },
      { label: 'Streetcars', raw: '50,000 MILES OF TRACK  $5,001', plain: 'How America tore up its streetcars, and how little it cost the people who did it.', link: ['Read this note', '/field-notes/the-streetcar-conspiracy/'] }
    ],
    open: 'Open Field Notes', more: [['Books', '/field-notes/category/books/'], ['Finance', '/field-notes/category/finance/'], ['Atlas', '/field-notes/atlas/']],
    scene: 'The road runs towards a city at night, but the towers are giant books with lit windows and titles down their spines. The red ribbon hangs from one of them.'
  },
  {
    id: 'garage', name: 'Garage', path: '/garage/', s: 2812,
    title: 'Show me the awkward part',
    text: 'The best conversations at Dasseti start when someone walks me through the awkward part of their day. Now we have something we can fix. At home the questions are my own, and this is where I work on them.',
    ribbon: 'Here, an extension lead',
    who: 'The sign on the door', pick: 'Open a door',
    choices: [
      { label: 'Regulatory Lens', raw: 'STATUS LIVE  SEC FILINGS', plain: 'What an investment adviser files, in one place.', link: ['Try Regulatory Lens', '/garage/form-adv-data-finder/'] },
      { label: 'Captains View', raw: 'STATUS LIVE  11 FIELDERS', plain: 'Move the fielders around and see if the rules allow it.', link: ['Try Captains View', '/garage/captains-view/'] },
      { label: 'Playbook', raw: 'STATUS LIVE  FIELDING STYLES', plain: 'Why a captain moves the field as a match changes.', link: ['Try the Fielding Style Playbook', '/garage/style-fielding/'] },
      { label: 'Worldview', raw: 'STATUS LIVE  EVERYDAY CHOICES', plain: 'Start with something you ate, watched or bought, and ask why.', link: ['Try Worldview', '/garage/worldview/'] },
      { label: 'CAIA Hub', raw: 'STATUS LIVE  STUDY GUIDES', plain: 'The ideas behind alternative investments, laid out for studying.', link: ['Open the CAIA Hub', '/caia/'] },
      { label: 'ADV Screener', raw: 'STATUS STILL BUILDING', plain: 'An easier way to compare investment advisers. Not finished yet.', link: ['Read the plan', '/garage/adv-screener/'] },
      { label: 'Manager Search', raw: 'STATUS STILL BUILDING', plain: 'Start with a manager’s name and find the right firm. Not finished yet.', link: ['Read the plan', '/garage/manager-search/'] }
    ],
    open: 'Open the Garage', more: [['Try the tools', '/journey/#garage'], ['Design experiments', '/journey/#beta-lab'], ['Startup stack', '/startup/']],
    scene: 'A row of seven garage doors beside the road, each with the name of a tool above it. Five have their lights on. The last two are still being built.'
  },
  {
    id: 'cricket', name: 'Cricket', path: '/play/cricket/', s: 2990,
    title: 'Seven to defend',
    text: 'I play league cricket in Florida and bowl right-arm fast. On October 1, 2024, the Hurricanes needed seven from the last over, and I had the ball. I still replay it.',
    ribbon: 'Here, the boundary rope',
    before: { raw: 'HURRICANES 89/4  NEED 7 FROM 6', plain: 'One clean over would end it.' },
    who: 'The scorer', pick: 'Bowl it again',
    choices: [
      { label: 'Dot', raw: 'DOT  NEED 7 FROM 5', plain: 'That was the start I wanted.', link: ['Read the whole over', '/field-notes/seven-to-defend-swat-vs-hurricanes/'] },
      { label: 'Two wides', raw: 'WIDES  NEED 5 FROM 5', plain: 'Then came the wobble.', link: ['Read the whole over', '/field-notes/seven-to-defend-swat-vs-hurricanes/'] },
      { label: 'Reset', raw: 'THREE DOTS  ONE WIDE  NEED 4 FROM 2', plain: 'The dots started to add up. Then another wide crept out.', link: ['Read the whole over', '/field-notes/seven-to-defend-swat-vs-hurricanes/'] },
      { label: 'Caught', raw: 'WICKET  NEED 4 FROM 1', plain: 'He tried to force it, and the ball went up.', link: ['Read the whole over', '/field-notes/seven-to-defend-swat-vs-hurricanes/'] },
      { label: 'Last ball', raw: 'DOT  92/5  WON BY 3 RUNS', plain: 'Full and straight. He pushed it back. Match over.', link: ['Read the whole over', '/field-notes/seven-to-defend-swat-vs-hurricanes/'] }
    ],
    open: 'Open Cricket', more: [['2026 season', '/play/cricket/#season-2026'], ['There and back', '/play/there-and-back/'], ['Match reports', '/field-notes/category/cricket/']],
    scene: 'A cricket ground beside the circuit, seen from the bowler’s mark, with the batter waiting and the fielders in place. The red ribbon is the rope around the boundary.'
  },
  {
    id: 'films', name: 'Films', path: '/films/', s: 3166,
    title: 'What the scorecard left out',
    text: 'The scorecard says we won by three runs. It doesn’t say what I was thinking before the last ball. So I made a short film about that, and another about a whole season.',
    ribbon: 'Here, a strip of film',
    who: 'The shot list', pick: 'Now showing',
    choices: [
      // While the film plays, the page swaps in the directions and lines of the shot on screen.
      { label: 'The scorecard', raw: 'THE BALL SLIPS PAST THE CREASE', plain: 'Seven runs to defend. And I bowled wide.', link: ['Watch the full film', '/films/?film=scorecard'] },
      { label: 'The next innings', raw: '108 MATCHES  2,236 RUNS  58 WICKETS', plain: 'What comes after nine? The next innings.', link: ['Watch the full film', '/films/?film=season'] }
    ],
    open: 'Open Films', more: [],
    scene: 'A drive-in cinema beside the road at night. Other race cars are parked in rows, watching my film on a big screen.'
  },
  {
    id: 'connect', name: 'Connect', path: '/connect/', s: 3384,
    title: 'Your turn',
    text: 'My favorite part of a new room is the conversation. So the lap ends with a postcard. Pick a stamp, turn it over and write. It opens in your own email, ready to send.',
    ribbon: 'Here, the string on the card',
    before: { raw: 'GREETINGS FROM LAND O’ LAKES', plain: 'What’s on your mind?' },
    who: 'The card', pick: 'Pick a stamp',
    choices: [
      { label: 'Due diligence', raw: 'TO C M NAFI  A DUE DILIGENCE QUESTION', plain: 'The part of our diligence that takes longest is…', link: ['Write this card', '/connect/?about=diligence'] },
      { label: 'Allocators', raw: 'TO C M NAFI  ALLOCATOR WORKFLOWS', plain: 'Right now our manager reviews work like this…', link: ['Write this card', '/connect/?about=allocators'] },
      { label: 'Software', raw: 'TO C M NAFI  ADOPTING SOFTWARE', plain: 'We bought a tool that nobody opens. It is…', link: ['Write this card', '/connect/?about=software'] },
      { label: 'A Field Note', raw: 'TO C M NAFI  ABOUT A FIELD NOTE', plain: 'The part that stayed with me was…', link: ['Write this card', '/connect/?about=note'] },
      { label: 'Cricket', raw: 'TO C M NAFI  CRICKET', plain: 'The best finish I ever saw was…', link: ['Write this card', '/connect/?about=cricket'] },
      { label: 'Just hello', raw: 'TO C M NAFI  HELLO', plain: 'I found your site through…', link: ['Write this card', '/connect/?about=hello'] }
    ],
    open: 'Open Connect', more: [],
    scene: 'The finish straight. A giant postcard from Land O’ Lakes, Florida, hangs over the road above five red lights, tied with the end of the ribbon.'
  }
];

export const end = {
  title: 'That was one lap',
  text: 'Nine corners, eight stops, and one ribbon that kept changing jobs. The places were different. What they asked of me was not: learn the room, then translate.',
  race: 'Race the lap',
  again: 'Go round again',
  scene: 'The whole circuit from above again, with the red ribbon running all the way round it.'
};

/** Corners passed on the way to a stop. Films and Connect are on the last straight, so they have none. */
export const onTheWay: Record<Stop['id'], number[]> = { story: [1], ideas: [2, 3], play: [4], notes: [5, 6], garage: [7, 8], cricket: [9], films: [], connect: [] };

export const race = {
  where: 'A time trial',
  title: 'Race the lap',
  text: 'Same road, same car. It steers itself, and you do the pedals. The clock starts when you cross the line.',
  keys: 'Hold the up arrow to drive and the down arrow to brake.',
  ready: 'Hold Gas to drive.',
  driving: 'Brake when the line on the road turns red.',
  auto: 'Driving itself. Press Gas or Brake to take over.',
  paused: 'Paused. Press Gas or Auto to carry on.',
  best: 'Your best',
  none: 'none yet',
  target: 'Lap to beat',
  // These follow the lap time. {gap} becomes a number of seconds.
  beaten: 'Quicker than the lap to beat, by {gap} seconds.',
  record: 'Your best so far, {gap} seconds off the lap to beat.',
  slower: '{gap} seconds off your best.',
  helped: 'Auto drove, so that one does not count. Your turn.',
  about: 'The lap to beat is a simulated one, from Where Does F1 Data Go?',
  leave: 'Back to the map'
};

/** Buttons and short messages. */
export const shell = {
  next: 'Next', back: 'Back', skip: 'Skip', finish: 'Finish', onward: 'On the way to',
  tour: 'Play the lap', stopTour: 'Stop the lap', race: 'Race', pause: 'Pause motion', resume: 'Play motion', simple: 'Simple view', full: '3D view', pages: 'All pages',
  loading: 'Loading the 3D view', noThree: 'This device could not open the 3D view, so here is the flat map.', slow: 'Running slowly? Simple view may suit this device better.', drag: 'Drag to look around'
};

export const number = (i: number) => String(i + 1).padStart(2, '0');

/**
 * The flat drawing, for simple view, small devices without 3D, and the first moment before the 3D
 * scene has loaded. The wide one is measured from the same circuit as the 3D scene, so it only needs
 * the direction of each label. The compact one, for small screens, has corners of its own: each row starts a
 * stretch of road at x, y and ends with the direction of its label.
 */
export const wideLabels: [dx: number, dy: number][] = [[-14, -62], [112, 36], [34, -44], [74, 34], [-8, 64], [-78, 20], [30, 56], [-92, -46]];
export const compact: [x: number, y: number, road: string, dx: number, dy: number][] = [
  [98, 404, 'H63 Q31 404 43 371 L113 208', -18, 42],
  [113, 208, 'Q129 174 91 164 L61 156 Q30 148 47 116 L75 64', -56, -6],
  [75, 64, 'Q84 48 102 48 H243 Q273 48 272 77 V94', -5, -47],
  [272, 94, 'V119 Q272 136 297 151 Q330 171 330 196 V223', 36, -41],
  [330, 223, 'V370 Q330 424 292 398 L246 365', -60, -19],
  [246, 365, 'L190 324 Q162 305 182 266 L201 229', 35, 76],
  [201, 229, 'Q224 185 188 177 Q169 174 158 203 L115 305 Q102 338 133 355 L155 366 Q179 377 165 404', 44, 46],
  [165, 404, 'Q162 410 147 407 Q133 404 122 404 H98', 28, 42]
];
