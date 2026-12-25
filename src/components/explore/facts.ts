/**
 * The parts of Explore that come from the rest of this site: the idea map, the note titles, the shot
 * lists of the films and the simulated lock-up. They are read when the site is built, so they are
 * never out of date. See lib/circuitFacts.ts for where they come from.
 */
import { stops, type Choice, type Stop } from '../../data/circuit.ts';
import type { Film } from './scene/films.ts';
import type { Graph } from './scene/ideas.ts';

export interface Facts {
  graph: Graph;
  /** Titles of the six notes at the front of the shelf, and of the ones behind them. */
  picks: string[];
  books: string[];
  films: Film[];
  /** What the map says about each reading thread, and where that thread starts. */
  threads: Pick<Choice, 'raw' | 'link'>[];
  /** The wheel speeds of the car in the moment its front left tyre locks. */
  lock: string;
}

/** The stops, with the gaps filled in. */
export function filled(facts: Facts): Stop[] {
  return stops.map(stop => {
    if (stop.id === 'ideas') return { ...stop, choices: stop.choices.map((choice, i) => ({ ...choice, ...facts.threads[i] })) };
    if (stop.id === 'play') return { ...stop, choices: stop.choices.map((choice, i) => i ? choice : { ...choice, raw: facts.lock }) };
    return stop;
  });
}
