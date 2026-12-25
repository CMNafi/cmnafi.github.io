/**
 * Where the facts come from.
 *
 * To cite one in the copy, write its key in double braces: "up to 350 kW{{fiaTech}}". The page
 * turns that into a small number that links to the list at the bottom. A key that does not exist
 * stops the build, so a citation can never point at nothing.
 *
 * The order here is the order on the page.
 */
export interface Source { title: string; who: string; when: string; url: string; used: string }

export const sources = {
  fiaTech: {
    title: '2026 Technical Regulations, Section C, Issue 21', who: 'FIA', when: '19 October 2026',
    url: 'https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_c_technical_-_iss_21_-_2026-10-19.pdf',
    used: 'The shared control unit and the FIA’s access to it (C8.2, C8.4), one-way telemetry (C8.5), cockpit lights and marshalling (C8.11, C8.12), test sensors (C8.14), timing transponders (C8.15), tyre, fuel and torque sensors (C10.7, C5.9, C5.13), and the electric limits (C5.2).'
  },
  fiaSport: {
    title: '2026 Sporting Regulations, Section B, Issue 07', who: 'FIA', when: '25 June 2026',
    url: 'https://api.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_b_sporting_-_iss_07_-_2026-06-25.pdf',
    used: 'Flags and light panels (B1.8), virtual safety car (B5.12), safety car (B5.13), red flag (B5.14), wing settings (B7.1), and the limit on team staff at the track (B9.2).'
  },
  jalopnik: {
    title: 'Formula One Telemetry: Explained', who: 'Jalopnik', when: '6 December 2020',
    url: 'https://jalopnik.com/formula-one-telemetry-explained-1845819678/', used: 'More than 120 sensors on a car.'
  },
  mercedes: {
    title: 'Feature: Data and Electronics in F1, Explained', who: 'Mercedes-AMG F1', when: 'Undated, read December 2026',
    url: 'https://www.mercedesamgf1.com/news/feature-data-and-electronics-in-f1-explained',
    used: 'More than 250 sensors, about 30 MB of live data a lap, two to three times more by cable, over 1 TB a car each weekend with video, and link times to the factory.'
  },
  lenovo: {
    title: 'Lenovo powers Formula 1’s modernized telemetry platform', who: 'Lenovo StoryHub', when: '21 May 2026',
    url: 'https://news.lenovo.com/powers-formula-1s-modernized-telemetry-platform/', used: 'More than 300 sensors a car, and about 8 TB of telemetry each weekend across the sport.'
  },
  si: {
    title: 'The AT&T Network Behind Red Bull’s Edge, Through Max Verstappen’s Eyes', who: 'Sports Illustrated', when: '17 November 2025',
    url: 'https://www.si.com/onsi/f1/the-at-t-network-behind-red-bull-edge-through-max-verstappen-eyes-exclusive', used: 'Nearly 750 sensors on one car.'
  },
  popsci: {
    title: '4 billion equations calculated for F1 team during race weekend', who: 'Popular Science', when: '21 November 2025',
    url: 'https://www.popsci.com/technology/oracle-red-bull-f1-team-data/', used: 'Close to 800 sensors on one car, up from about 250.'
  },
  beru: {
    title: 'BERU f1systems Develops Infra Red Tyre Heat Sensor', who: 'Tyrepress', when: '5 January 2009',
    url: 'https://www.tyrepress.com/2009/01/beru-f1systems-develops-infra-red-tyre-heat-sensor/', used: 'A wheel sensor that sent pressure and temperature once a second.'
  },
  tag700: {
    title: 'TAG-700', who: 'Motion Applied', when: 'Undated, read December 2026',
    url: 'https://motionapplied.com/products/tag-700/', used: 'Many sensor inputs read 10,000 times a second, and eight of them 800,000 times.'
  },
  openf1: {
    title: 'OpenF1 API', who: 'OpenF1, an unofficial project', when: 'Undated, read December 2026',
    url: 'https://openf1.org/docs', used: 'Public car data and positions arrive about 3.7 times a second, and which channels are included.'
  },
  brakes: {
    title: 'Explaining the complicated art of F1 braking', who: 'Autosport', when: 'Edited 9 September 2026',
    url: 'https://www.autosport.com/f1/news/explaining-the-complicated-art-of-f1-braking/10852436/', used: 'Discs working at around 1,200 °C, and how the rear brakes share the work with the hybrid system.'
  },
  rakes: {
    title: 'What is an F1 aero rake?', who: 'Motor Sport Magazine', when: '21 February 2024, updated 26 February 2025',
    url: 'https://motorsportmagazine.com/articles/single-seaters/f1/what-is-an-f1-aero-rake', used: 'What the grids of probes are for.'
  },
  terms: {
    title: 'Boost, overtake mode, active aero: Key 2026 F1 terms explained', who: 'The Race', when: '7 January 2026',
    url: 'https://www.the-race.com/formula-1/boost-overtake-mode-active-aero-recharge-key-2026-terms-explained', used: 'DRS was dropped after 15 seasons, and moving wings took its place.'
  },
  f1i: {
    title: 'F1 telemetry: The data race', who: 'F1i', when: '27 September 2016',
    url: 'https://f1i.com/magazine/73067-f1-telemetry-data-race.html', used: '35 MB a lap, about 30 GB a weekend for two cars, and data being sent again after a gap such as Monaco’s tunnel.'
  },
  williams: {
    title: 'Big data: How one F1 team creates more information than it can handle', who: 'RaceFans', when: '14 February 2018',
    url: 'https://www.racefans.net/?p=358745', used: '80 to 100 GB of telemetry a weekend, or 160 to 200 GB with everything else.'
  },
  mclarenLink: {
    title: 'Solving for the future of race operations today', who: 'Autosport', when: 'Edited 9 March 2023',
    url: 'https://www.autosport.com/f1/news/solving-for-the-future-of-race-operations-today/10387043/', used: 'Track to factory in 18 ms from the Netherlands, 181 ms from Singapore and close to 400 ms from Australia.'
  },
  mclarenRoom: {
    title: 'How McLaren uses high-tech to make race-deciding strategy calls', who: 'Autosport', when: 'Edited 26 October 2022',
    url: 'https://www.autosport.com/f1/news/how-mclaren-uses-high-tech-to-make-race-deciding-strategy-calls/10387019/', used: '40 engineers in the race room at the factory.'
  },
  redbullRoom: {
    title: 'Behind the scenes of Red Bull’s mission control', who: 'Autosport', when: '5 February 2018',
    url: 'https://www.autosport.com/f1/news/behind-the-scenes-of-red-bulls-mission-control-5110372/5110372/', used: 'A window of about ten seconds on each lap to make the call, in a simulated race.'
  },
  tyres: {
    title: 'The beginner’s guide to F1 tyres', who: 'Formula 1', when: 'Undated, read December 2026',
    url: 'https://www.formula1.com/en/latest/article/the-beginners-guide-to-f1-tyres.61SvF0Kfg29UR2SPhakDqd', used: 'Tyre colours, and using two dry compounds in a dry race.'
  },
  raceControl: {
    title: 'Inside the tech system and AI policing Formula 1', who: 'The Race', when: '30 April 2025',
    url: 'https://www.the-race.com/formula-1/inside-the-tech-system-and-ai-policing-formula-1/', used: 'About 60 camera feeds and more than 30 intercom channels, and software that leaves people about 5% of the flagged track limit cases.'
  },
  broadcast: {
    title: 'Behind the scenes of F1’s immense broadcast operation', who: 'Autosport', when: 'Edited 21 January 2024',
    url: 'https://www.autosport.com/f1/news/behind-the-scenes-of-f1s-immense-broadcast-operation/10510865/', used: '30 timing loops, 28 trackside cameras, 90 onboard cameras, 147 microphones, 500 TB a race, and 180 to 250 ms to Biggin Hill.'
  },
  biggin: {
    title: 'Behind the scenes at sport’s most advanced broadcast HQ', who: 'The Race', when: '16 November 2025',
    url: 'https://www.the-race.com/formula-1/behind-the-scenes-most-advanced-sport-broadcast-hq-f1/', used: '160 ms from Melbourne, and 600 TB a race.'
  },
  aws: {
    title: 'F1 Insights powered by AWS', who: 'Amazon Web Services', when: 'Undated, read December 2026',
    url: 'https://aws.amazon.com/sports/f1', used: 'Battle Forecast uses track history and projected pace, and a figure of 300 sensors.'
  }
} satisfies Record<string, Source>;

export type SourceKey = keyof typeof sources;
export const sourceList = (Object.entries(sources) as [SourceKey, Source][]).map(([key, source], i) => ({ key, number: i + 1, ...source }));

const safe = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Turn copy with {{citations}} into HTML. */
export function cited(text: string) {
  return safe(text).replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const source = sourceList.find(item => item.key === key);
    if (!source) throw new Error(`The copy cites "${key}", but sources.ts has no such source.`);
    return `<a class="cite" href="#source-${source.number}" aria-label="Source ${source.number}: ${safe(source.who)}">${source.number}</a>`;
  });
}

/** Things worth knowing that I went looking for and did not find. */
export const notFound = [
  'How much the radio link between car and garage can carry.',
  'How often a team reads its brake, tyre or driver sensors today. The figures I found are old, or describe what the electronics could do.',
  'Whether the sensor counts above count the same things.'
];

/** Sums I did myself, so nobody mistakes them for published numbers. */
export const estimates = [
  { claim: 'About 3 megabits a second by radio', how: '30 to 35 MB spread over a lap of 80 to 90 seconds.' },
  { claim: 'About 11 seconds of full electric power', how: 'A 4 MJ battery window divided by 350 kW.' }
];
