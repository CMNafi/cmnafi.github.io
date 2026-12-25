/**
 * Every word on the page, in reading order. Edit here.
 *
 * House rules: first person, plain verbs, no exclamation points, no em dashes. Hard numbers carry
 * a {{source}} from sources.ts. Numbers with a function next to them come from the simulation.
 */
import { lapClock, read } from './sim/lap.ts';
import { Show, type Spot, type Graphic, type Stage } from './sim/show.ts';
import type { Flag } from './sim/race.ts';
import type { SourceKey } from './sources.ts';

const show = new Show(), { raceLap, pushLap } = show;
const middle = raceLap.lock.time + raceLap.lock.length / 2;
const whole = (value: number, digits = 3) => String(Math.round(value)).padStart(digits, '0');

export const meta = {
  title: 'Where Does F1 Data Go?',
  description: 'One locked tyre, followed from a Formula 1 car to the pit wall, race control and the TV graphic. An interactive 3D explainer I built to understand it, with a simulated lap and every source listed.'
};

export const intro = {
  title: 'Where Does F1 Data Go?',
  text: [
    'A car brakes at the end of a straight, one tyre smokes, and a moment later the TV can tell me why the next corner was slow. I follow Formula 1 closely, and I wanted to understand how that gets from the car to me.',
    'So I picked one moment, a front tyre locking for less than half a second, and followed it through five rooms. Each room says the same thing in its own language.'
  ],
  start: 'Follow the data',
  lap: 'Run a simulated lap',
  note: 'Everything that moves here is simulated. The facts are sourced at the bottom.'
};

export interface StageCopy {
  id: Exclude<Stage, 'intro' | 'lap'>;
  hash: string;
  /** Name on the progress line. */
  name: string;
  title: string;
  text: string[];
  /** The personal note, and the page it comes from. */
  note: { text: string; link: string; href: string };
  /** The same moment, as this room says it and as I would say it. */
  says: { who: string; raw: string; plain: string };
  /** For people who cannot see the 3D view. */
  scene: string;
}

export const stages: StageCopy[] = [
  {
    id: 'car', hash: 'on-the-car', name: 'On the car',
    title: 'It starts with a wheel that stops turning',
    text: [
      'This is late in a braking zone, slowed down twenty times. The front left tyre has locked. It is sliding instead of rolling, so it smokes and heats up while the other three carry on. The driver feels it. The car writes it down.',
      'I found sensor counts from more than 120{{jalopnik}} to close to 800{{popsci}}. They come from different years and different teams, so I kept them all.'
    ],
    note: {
      text: 'At Mayo Clinic I learned that messy, real-world data isn’t an obstacle to the job. It is the job. That chapter gave this corner its name.',
      link: 'Rochester, 2021', href: '/story/#rochester-mayo'
    },
    says: { who: 'The car', raw: `WSPD_FL ${whole(read(raceLap, 'wheelFL', middle))}  WSPD_FR ${whole(read(raceLap, 'speed', middle))}  BRK_F ${whole(read(raceLap, 'brake', middle) * 100, 2)}`, plain: 'One wheel has almost stopped. The other three have not.' },
    scene: 'A navy, red and yellow racing car in slow motion on a floodlit circuit at night. Smoke trails from its front left tyre and the brake disc glows orange.'
  },
  {
    id: 'link', hash: 'off-the-car', name: 'Off the car',
    title: 'Then the car says so, by radio',
    text: [
      'Antennas around the track pick up what the car is saying and pass it to the garage. The packets here are slowed down enormously. Watch for the yellow one, because that is our moment.',
      'It is a one-way street. The rules do not let a team send telemetry back to the car{{fiaTech}}, so whatever they learn has to go back as a voice.'
    ],
    note: {
      text: 'At sixteen I moved to a school in China without speaking the language. Saying something is only half of it. It also has to arrive.',
      link: 'Changshu, 2016', href: '/story/#changshu-uwc'
    },
    says: { who: 'The link', raw: 'CAR 66  SEQ 8841  RX OK  MISSING 0', plain: 'The message arrived, and nothing is missing.' },
    scene: 'The car drives through the circuit at night. Glowing packets rise from it to a trackside antenna, then run along the track to the garage. One packet is yellow.'
  },
  {
    id: 'wall', hash: 'pit-wall', name: 'Pit wall and factory',
    title: 'Somebody has to decide if it matters',
    text: [
      'On the pit wall, our moment is a small dip in one line on a screen full of lines. A second room is watching the same numbers from the factory. A team may bring 60 operational staff to the track{{fiaSport}}, and McLaren has described another 40 engineers in its room at home{{mclarenRoom}}.',
      'They all want to know the same thing. Is the tyre damaged, or was it only hot for a moment?'
    ],
    note: {
      text: 'At Dasseti I sit between two groups who both know exactly what they mean and rarely mean the same thing. A lot of numbers go in, and one useful sentence has to come out.',
      link: 'My job, since 2023', href: '/story/#dasseti'
    },
    says: { who: 'The pit wall', raw: '“Front left up seventeen, coming back. Stay out.”', plain: 'That tyre got hot and is cooling down. No need to stop.' },
    scene: 'Looking over the shoulders of a row of engineers in headsets on the pit wall. Their screens show lap traces, a track map and tyre condition. The grandstand is lit behind them.'
  },
  {
    id: 'control', hash: 'race-control', name: 'Race control',
    title: 'Race control asks a different question',
    text: [
      'The team wants to know if the car is still fast. Race control wants to know if everyone is still safe. A puff of smoke from a car that keeps going needs nothing from them, so nothing happens.',
      'But what if it had not kept going? Pick a flag, and our car stops at turn five. The FIA can read the shared control unit in every car{{fiaTech}}, and about 60 camera feeds come into this room{{raceControl}}.'
    ],
    note: {
      text: 'At twelve I went to a military school where the rules were written down. How the place actually worked was not. The rule book lists the answers here too. Somebody still has to read the room and pick one.',
      link: 'Rangpur, age 12', href: '/story/#rangpur-discipline'
    },
    says: { who: 'Race control', raw: 'CAR 66  TURN 5  NOTED  NO FURTHER ACTION', plain: 'The car stayed on the road and nobody is in danger. Carry on.' },
    scene: 'The whole circuit from above at night, with twelve glowing dots for the cars, bright lines across the road for timing loops, and a yellow beam where the tyre locked.'
  },
  {
    id: 'broadcast', hash: 'broadcast', name: 'Broadcast',
    title: 'And then it reaches me',
    text: [
      'The same moment again, now as a picture with words on it. A graphic has to work for someone who only just looked up, so most of the detail has to go.',
      'One race was covered by 28 trackside cameras, 90 onboard cameras and 147 microphones{{broadcast}}. The pictures go to Biggin Hill in England and back out to the world. That first trip has been put at 160{{biggin}} to 250{{broadcast}} milliseconds.'
    ],
    note: {
      text: 'I play league cricket, and I once made a short film about what a scorecard left out. The number was right. It just wasn’t the whole story.',
      link: 'What the scorecard left out', href: '/films/?film=scorecard'
    },
    says: { who: 'The TV', raw: 'LOCK-UP  TURN 5  66 NAF', plain: 'That puff of smoke is why the next corner was slow.' },
    scene: 'A trackside television shot following the car, with broadcast graphics over the picture.'
  }
];

/* ------------------------------------------------------------------ stage one */

export interface SpotCopy { id: Spot; name: string; measures: string; text: string; rate: string; live: { label: string; unit: string; channel: string }[] }
export const spots: SpotCopy[] = [
  {
    id: 'tyres', name: 'Tyres', measures: 'Pressure and temperature, inside each wheel',
    text: 'The rules require these sensors, and every team gets them from the same supplier{{fiaTech}}. This is where our moment shows up first.',
    rate: 'Once a second for a wheel sensor in 2009{{beru}}. I found no current figure.',
    live: [{ label: 'Front left wheel', unit: 'km/h', channel: 'wheelFL' }, { label: 'Front left tyre', unit: '°C', channel: 'tyreFL' }, { label: 'Pressure', unit: 'psi', channel: 'pressureFL' }]
  },
  {
    id: 'brakes', name: 'Brakes', measures: 'How hard the driver presses, and how hot the discs get',
    text: 'Discs can work at around 1,200 °C. At the back, electronics read the pedal and split the job between the discs, the engine and the hybrid system{{brakes}}.',
    rate: 'Not published, as far as I could find.',
    live: [{ label: 'Pedal', unit: '%', channel: 'brake' }, { label: 'Front discs', unit: '°C', channel: 'discF' }, { label: 'Rear discs', unit: '°C', channel: 'discR' }]
  },
  {
    id: 'power', name: 'Power unit', measures: 'Engine speed, fuel flow, torque and battery charge',
    text: 'A fuel flow meter and torque sensors are compulsory{{fiaTech}}. The FIA can read them too, which is how it knows whether a car is inside its limits.',
    rate: 'The shared control unit can read many of its inputs 10,000 times a second{{tag700}}. That is what the box can do, not what a team asks of it.',
    live: [{ label: 'Engine', unit: 'rpm', channel: 'rpm' }, { label: 'Electric motor', unit: 'kW', channel: 'electric' }, { label: 'Battery', unit: 'MJ', channel: 'battery' }]
  },
  {
    id: 'air', name: 'Air', measures: 'Air pressure around the bodywork',
    text: 'The yellow grids are called rakes: rows of small probes that check whether the air does what the wind tunnel promised{{rakes}}. On a race weekend, extra test sensors like these are allowed only in the first two practice sessions{{fiaTech}}.',
    rate: 'Not published, as far as I could find.',
    live: [{ label: 'Speed', unit: 'km/h', channel: 'speed' }, { label: 'Downforce, my guess', unit: 'kg', channel: 'downforce' }]
  },
  {
    id: 'position', name: 'Position', measures: 'Where the car is on the circuit',
    text: 'A positioning unit feeds the FIA’s marshalling system, and two transponders mark every crossing of a timing loop{{fiaTech}}.',
    rate: 'About 3.7 positions a second in the public data{{openf1}}.',
    live: [{ label: 'Into the lap', unit: 'm', channel: 's' }, { label: 'Sideways force', unit: 'g', channel: 'gLat' }, { label: 'Braking force', unit: 'g', channel: 'gLong' }]
  },
  {
    id: 'driver', name: 'Driver', measures: 'Steering, throttle, brake and gear',
    text: 'The part I find most human. These lines are a record of what somebody decided to do.',
    rate: 'About 3.7 times a second in the public data{{openf1}}. I found no figure for the team’s own feed.',
    live: [{ label: 'Steering', unit: '°', channel: 'steer' }, { label: 'Throttle', unit: '%', channel: 'throttle' }, { label: 'Gear', unit: '', channel: 'gear' }]
  }
];

export const counts: { count: number; label: string; source: SourceKey; who: string }[] = [
  { count: 120, label: '120+', source: 'jalopnik', who: 'Jalopnik, 2020' },
  { count: 250, label: '250+', source: 'mercedes', who: 'Mercedes, undated' },
  { count: 300, label: '300+', source: 'lenovo', who: 'Lenovo, 2026' },
  { count: 750, label: '~750', source: 'si', who: 'Sports Illustrated, 2025' },
  { count: 800, label: '~800', source: 'popsci', who: 'Popular Science, 2025' }
];

export const wings = {
  lead: 'Until 2025, a driver close behind another car could open a flap in the rear wing. That was DRS, and it lasted 15 seasons{{terms}}. In 2026 it went, and the front and rear wings now have two settings instead{{fiaSport}}.',
  corner: 'Corner setting. The flaps close, the car gets more grip and more drag, and braking fills the battery.',
  straight: 'Straight setting. The flaps open, the car slips through the air, and the battery pays its energy back.',
  energy: 'The electric motor may use up to 350 kW, and the battery may swing by 4 MJ{{fiaTech}}. By my sum that is about 11 seconds at full power, so when to spend it is a real decision.'
};

/* ------------------------------------------------------------------ stage two */

export const link = {
  signal: 'If the signal drops, in a tunnel for example, the car keeps its data and sends it again{{f1i}}. Try it.',
  /** The subtitle while the signal is cut, and while the car catches up afterwards. */
  silent: { raw: 'CAR 66  NO SIGNAL', plain: 'It has been said. It hasn’t arrived yet.' },
  catching: { raw: 'CAR 66  RX OK  CATCHING UP', plain: 'Here comes everything it was holding.' },
  lanes: [
    { from: 'Netherlands', ms: 18 }, { from: 'Singapore', ms: 181 }, { from: 'Australia', ms: 400 }
  ],
  lanesNote: 'McLaren’s figures from the track to its factory in England{{mclarenLink}}, played ten times slower. Mercedes says within 10 ms in Europe and around 300 ms from Australia or Japan{{mercedes}}.',
  volume: 'Each square is 5 MB. A lap sends 30{{mercedes}} to 35 MB{{f1i}} by radio, about 3 megabits a second by my sum. The rest waits for a cable, and that is two to three times more{{mercedes}}.',
  weekends: [
    { what: 'Two cars, 2016', size: 'About 30 GB', source: 'f1i' as SourceKey },
    { what: 'Williams telemetry, 2018', size: '80 to 100 GB', source: 'williams' as SourceKey },
    { what: 'One Mercedes, with video', size: 'Over 1 TB', source: 'mercedes' as SourceKey },
    { what: 'The whole sport, 2026', size: 'About 8 TB', source: 'lenovo' as SourceKey }
  ],
  weekendsNote: 'A whole weekend. These count different things, so I would not compare them too closely.'
};

/* ------------------------------------------------------------------ stage three */

export const wall = {
  tyreCall: 'A dry race needs two different dry tyres{{tyres}}, so everyone has to stop. Too early and the second set wears out. Too late and the first one does. One team’s practice race gave them about ten seconds a lap to decide{{redbullRoom}}. Take as long as you like.',
  invented: 'Fifty laps, one stop, invented numbers.'
};

/* ------------------------------------------------------------------ stage four */

/** Each choice also changes the subtitles. The first one is the stage's own line. */
export const flags: { id: Flag; name: string; short: string; raw?: string; plain?: string; text: string }[] = [
  { id: 'green', name: 'Clear', short: 'Clear', text: 'Our car locked a wheel, stayed on the road and carried on. Everyone races, and the gaps move around on their own.' },
  { id: 'yellow', name: 'Yellow flag', short: 'Yellow', raw: 'CAR 66 STOPPED  TURN 5  YELLOW FLAG', plain: 'A car has stopped near turn five. Be careful there.', text: 'Trouble beside the track. Slow down, be ready to change direction and do not overtake in that stretch{{fiaSport}}. Everywhere else, the race goes on.' },
  { id: 'vsc', name: 'Virtual safety car', short: 'Virtual', raw: 'CAR 66 STOPPED  TURN 5  VSC DEPLOYED', plain: 'Everyone slow down, and keep the gap you have.', text: 'Everyone slows down at once, all the way round, and stays above a minimum time set by the FIA{{fiaSport}}. Watch the gaps. They hold.' },
  { id: 'sc', name: 'Safety car', short: 'Safety car', raw: 'CAR 66 STOPPED  TURN 5  SAFETY CAR DEPLOYED', plain: 'Line up behind this car until the track is clear.', text: 'A real car leads the queue, with no more than ten car lengths between cars{{fiaSport}}. Watch the gaps. They close, and a big lead is gone.' },
  { id: 'red', name: 'Red flag', short: 'Red', raw: 'CAR 66 STOPPED  TURN 5  RED FLAG', plain: 'Too dangerous to carry on. Everyone come back.', text: 'Stop. Everyone drives slowly to the pit lane and lines up in the order they arrive{{fiaSport}}.' }
];

export const loops = {
  text: 'About 30 loops are laid across the track{{broadcast}}, and each car carries two transponders{{fiaTech}}. When a car crosses a loop, the system knows who and when. The running order is built from those crossings.',
  people: 'Not everything is a flag. Software now sorts possible track limit cases and leaves people about 5% of them to judge{{raceControl}}.'
};

/* ------------------------------------------------------------------ stage five */

export const graphics: { id: Graphic; name: string; text: string }[] = [
  { id: 'tower', name: 'Timing tower', text: 'Order and gaps, from the timing loops.' },
  { id: 'tyres', name: 'Tyre icons', text: 'Red is soft, yellow is medium, white is hard{{tyres}}.' },
  { id: 'speed', name: 'Speed and pedals', text: 'From the car, about 3.7 times a second in the public feed{{openf1}}.' },
  { id: 'tracker', name: 'Driver tracker', text: 'Dots on a map, from each car’s position.' },
  { id: 'battle', name: 'Battle forecast', text: 'A guess at when one car catches another. The real one uses track history and projected pace{{aws}}. Mine only divides the gap by the difference in pace.' }
];
export const broadcastNote = 'A race has been put at 500{{broadcast}} to 600 TB{{biggin}} of data, most of it pictures.';

export const recap = {
  title: 'One moment, five rooms',
  text: 'The same tyre, the same half second. This is what each room heard, and what I think it meant.'
};

export const surprise = {
  title: 'What surprised me building this',
  text: [
    'I expected the surprise to be a number. It was a rule. Hundreds of sensors talk all the way from the car to the factory, and the team is not allowed to send any of it back.',
    'After all that data, the last step is one person finding the right few words for somebody who is busy. I do a much slower version of that for a living, and I did not expect to find it here.'
  ]
};

/** The way out, and the way back into the rest of the site. */
export const onward = {
  text: 'Turn five is also a stop on my own lap. The same circuit runs past everything else I write, build and play.',
  circuit: 'See the rest of the lap',
  lap: 'Run the simulated lap',
  back: 'Back to the Race Center'
};

/* ------------------------------------------------------------------ lap mode */

export const lap = {
  hash: 'lap',
  title: 'One lap, start to finish',
  text: [
    'I am a big Max Verstappen fan, Red Bull Racing all the way. What I like most is how plain he makes it look: go out, get it done, come home. This lap tries to drive like that.',
    'It is a made-up car on a made-up circuit. Each corner is named after a place I have lived or worked.'
  ],
  label: 'Simulated data, not real telemetry',
  scene: 'The car drives a full lap of the circuit at night. Captions describe each corner.'
};

/** Captions for the lap: from this many metres on, show this. */
export const captions: { from: number; text: string }[] = [
  { from: 0, text: 'Over the line, flat out.' },
  { from: 120, text: 'Turn 1, Dinajpur. Home corner. Brake late and trust it.' },
  { from: 300, text: 'Back on the throttle. No need to think about it twice.' },
  { from: 520, text: 'Turn 2, Rangpur. Keep your own rhythm.' },
  { from: 720, text: 'Wings open. Let it run.' },
  { from: 824, text: 'Turn 3, Changshu. Nothing looks familiar, so look further ahead.' },
  { from: 1125, text: `First sector, ${pushLap.sectors[0].toFixed(3)}. Good. Next one.` },
  { from: 1236, text: 'Turn 4, Decorah. Left, then right. Be patient with the throttle.' },
  { from: 1400, text: 'The long run. The battery does some of the work here.' },
  { from: 1562, text: 'Turn 5, Rochester. Big stop.' },
  { from: Math.round(pushLap.lock.s) + 4, text: 'Front left locks. Less than half a second. Leave it behind.' },
  { from: 1830, text: 'A bit wide. The exit still counts.' },
  { from: 1960, text: 'Turn 6, SkyBridge. One calm input.' },
  { from: 2112, text: `Second sector, ${pushLap.sectors[1].toFixed(3)}. Still there.` },
  { from: 2175, text: 'Turn 7, BlackRock. Give up the first part to win the second.' },
  { from: 2430, text: 'Settle the car. Nearly home.' },
  { from: 2570, text: 'Turn 8, Dasseti. Two corners that have to agree.' },
  { from: 2860, text: 'Turn 9, Land O’ Lakes. Last one. All the way round.' },
  { from: 3150, text: 'Everything that is left, to the line.' }
];
export const captionReady = 'Ready when you are.';
export const captionDone = `${lapClock(pushLap.time)}. No drama. Job done.`;

export const shell = {
  play: 'Play',
  pause: 'Pause motion', resume: 'Play motion',
  simple: 'Simple view', full: '3D view',
  sources: 'Sources',
  back: 'Back', next: 'Next',
  drag: 'Drag to look around',
  slow: 'Slow motion, 1/20 speed',
  stillCar: 'A still picture of a navy, red and yellow racing car on a circuit at night. Smoke trails from its front left tyre.',
  flatMap: 'A flat map of the circuit, with a dot for every car.',
  loading: 'Setting up the 3D scene',
  noThree: 'This device could not start the 3D scene, so here is the simple view. The story and the controls are the same.'
};
