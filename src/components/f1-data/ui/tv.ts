/** The television graphics of stage five, drawn over the picture. */
import { TEAMS } from '../draw.ts';
import { gaps, type Show } from '../sim/show.ts';
import { drawMap } from './charts.ts';
import { $, say } from './dom.ts';

/** Tyre colours: red is soft, yellow is medium, white is hard. Which car has which is made up. */
const TYRES = ['#ffcf31', '#ffcf31', '#f4f8ff', '#ffcf31', '#ff3b52', '#f4f8ff', '#ffcf31', '#ffcf31', '#ff3b52', '#f4f8ff', '#ffcf31', '#ffcf31'];
const ROWS = 8;

export function createTv(show: Show) {
  const box = $('.tv'), tower = $('[data-tv="tower"]'), pedals = $('[data-tv="speed"]'), tracker = $<HTMLCanvasElement>('[data-tv="tracker"]'), battle = $('[data-tv="battle"]'), lock = $('[data-tv-lock]');
  const go = $('.go u', pedals), stop = $('.stop u', pedals), speed = $('[data-tv-speed]'), gear = $('[data-tv-gear]');
  tower.innerHTML = Array.from({ length: ROWS }, (_, i) => `<li><b>${i + 1}</b><i></i><span></span><u></u></li>`).join('');
  const rows = [...tower.children].map(row => ({ row, team: $('i', row), name: $('span', row), gap: $('u', row) }));
  let last = -1;

  return {
    update(now: number) {
      const on = show.stage === 'broadcast';
      box.hidden = !on;
      if (!on) return;
      const { graphics } = show;
      tower.hidden = !graphics.tower; pedals.hidden = !graphics.speed; tracker.hidden = !graphics.tracker; battle.hidden = !graphics.battle;
      tower.classList.toggle('tyres-on', graphics.tyres);
      const since = show.clock - show.raceLap.lock.time;
      lock.classList.toggle('on', since > 0.5 && since < 4.6);
      if (graphics.speed) {
        say(speed, String(Math.round(show.now('speed')))); say(gear, String(show.now('gear')));
        go.style.transform = `scaleX(${show.now('throttle')})`; stop.style.transform = `scaleX(${Math.min(1, show.now('brake'))})`;
      }
      if (graphics.tracker) drawMap(tracker, show, { padding: 12 });
      if (now - last < 380 && now > last) return;
      last = now;
      const list = gaps(show.field);
      rows.forEach(({ row, team, name, gap }, i) => {
        const { car, gap: behind } = list[i];
        row.classList.toggle('ours', car.number === 66);
        team.style.background = TEAMS[car.entry];
        const html = `${car.code}<em class="tyre" style="border-color:${TYRES[car.entry]}"></em>`;
        if (name.innerHTML !== html) name.innerHTML = html;
        say(gap, i ? `+${behind.toFixed(1)}` : 'Leader');
      });
      if (graphics.battle) {
        const at = list.findIndex(item => item.car.number === 66), ours = list[at], ahead = list[at - 1] ?? list[at + 1];
        const closing = (ours.car.pace - ahead.car.pace) * show.raceLap.time, laps = Math.ceil(Math.max(0, ours.ahead - 0.6) / closing);
        say($('[data-tv-a]'), ours.car.code); say($('[data-tv-b]'), ahead.car.code); say($('[data-tv-gap]'), `${ours.ahead.toFixed(1)} s`);
        say($('[data-tv-when]'), laps <= 1 ? 'Close enough to try something' : closing > 0 ? `Within range in about ${laps} laps` : `${ahead.car.code} is getting away`);
      }
    }
  };
}
