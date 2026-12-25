/** Collects what Explore shows from the rest of the site. Runs when the site is built, never in the browser. */
import type { Facts } from '../components/explore/facts';
import { read, simulate } from '../components/f1-data/sim/lap';
import { stops } from '../data/circuit';
import cover from '../data/cover-film.json';
import season from '../data/season-film.json';
import { getFieldNotesGraph } from './field-notes-graph';

const KINDS = { essay: 0, book: 1, cricket: 2, tool: 3 };
/** How many books stand in the rows behind the six at the front. */
const BEHIND = 18;

interface Shot { at: number; lines: string[]; direction?: string; date?: string; event?: string; value?: string; unit?: string }
/** What the shot list would say. The first film has directions, and the season has a scoreboard. */
const raw = ({ direction, date, event, value, unit }: Shot) =>
  direction ? direction.split(/\.\s|\.$/)[0].toUpperCase() : date || value ? [date, value && `${value} ${unit ?? ''}`.trim(), !value && event].filter(Boolean).join('  ').toUpperCase() : 'THE NEXT INNINGS  2026';
const film = ({ title, duration, shots }: { title: string; duration: number; shots: Shot[] }, src: string) =>
  ({ title: title.replace(/\s*·.*$/, ''), length: `${duration} seconds`, src, shots: shots.map(shot => ({ at: shot.at, raw: raw(shot), plain: shot.lines.join(' ') })) });

export async function collectFacts(): Promise<Facts> {
  const { nodes, edges, tracks } = await getFieldNotesGraph(), at = new Map(nodes.map((node, i) => [node.id, i]));
  const threads = tracks.map(track => track.ids.flatMap(id => at.get(id) ?? []));

  const front = stops.find(stop => stop.id === 'notes')!.choices.map(choice => nodes.find(node => node.href === choice.link[1])!.title);
  const rest = nodes.filter(node => node.nodeType !== 'tool' && !front.includes(node.title));

  const lap = simulate({ style: 'race' }), now = lap.lock.time + lap.lock.length * 0.5;
  const speed = (channel: 'speed' | 'wheelFL') => String(Math.round(read(lap, channel, now))).padStart(3, '0');

  return {
    graph: { nodes: nodes.map(node => [node.title, KINDS[node.nodeType], node.spineId - 1]), links: edges.map(edge => [at.get(edge.sourceId)!, at.get(edge.targetId)!]), threads },
    picks: front,
    // A mix of old and new, evenly spread over the years. Short titles are easier to read on a spine.
    books: Array.from({ length: BEHIND }, (_, i) => rest[Math.floor(i * rest.length / BEHIND)].title),
    films: [film(cover, '/what-the-scorecard-left-out.mp4'), film(season, '/the-next-innings.mp4')],
    threads: tracks.map((track, i) => { const first = nodes[threads[i][0]]; return { raw: `${track.short.toUpperCase()}  ${threads[i].length} IN A ROW`, link: [`Start with ${first.title}`, first.href] }; }),
    lock: `WSPD_FL ${speed('wheelFL')}  WSPD_FR ${speed('speed')}`
  };
}
