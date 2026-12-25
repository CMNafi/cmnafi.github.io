// Behaviour for the Connect postcard. Nothing here sends anything: the finished
// note is handed to the visitor's own email app, Gmail, or the clipboard.
const EMAIL = 'nafi@cmnafi.com';
const DRAFT_KEY = 'cmnafi.connect.draft';
const TIME_ZONE = 'America/New_York';
const LATITUDE = 28.22;
const LONGITUDE = -82.46;
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
// Some Windows mail apps cut off mailto links beyond roughly this length
const MAILTO_LIMIT = 2000;

const RAD = Math.PI / 180;

/** Solar elevation and hour angle in degrees (low-precision almanac formula). */
export function sunPosition(date: Date) {
  const days = date.getTime() / 86400000 - 10957.5;
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const longitude = (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude)) / RAD;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));
  const sidereal = (18.697374558 + 24.06570982441908 * days) * 15;
  const hourAngle = ((((sidereal + LONGITUDE - ascension) % 360) + 540) % 360) - 180;
  const elevation = Math.asin(
    Math.sin(LATITUDE * RAD) * Math.sin(declination) +
      Math.cos(LATITUDE * RAD) * Math.cos(declination) * Math.cos(hourAngle * RAD)
  );
  return { elevation: elevation / RAD, hourAngle };
}

// Sun elevation, then sky top / middle / horizon, far land, near land
type Light = [number, string, string, string, string, string];
const LIGHT: Light[] = [
  [-16, '#0a1322', '#14253c', '#24405a', '#0b1622', '#050b12'],
  [-6, '#1a2947', '#56496f', '#c67a5e', '#151b30', '#090d18'],
  [0, '#2b4770', '#a96b6e', '#f0a261', '#26253a', '#10131f'],
  [10, '#2d6484', '#7fa6a6', '#f1cf97', '#27433f', '#11211f'],
  [35, '#246a90', '#5d9fb4', '#cde2d3', '#2c5747', '#12281f']
];

function mix(a: string, b: string, t: number) {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t)).join(' ')})`;
}

function paintSky(root: HTMLElement, now: Date) {
  const { elevation, hourAngle } = sunPosition(now);
  const height = Math.min(35, Math.max(-16, elevation));
  let i = 0;
  while (i < LIGHT.length - 2 && height > LIGHT[i + 1][0]) i++;
  const from = LIGHT[i];
  const to = LIGHT[i + 1];
  const t = (height - from[0]) / (to[0] - from[0]);
  ['--sky-top', '--sky-mid', '--sky-low', '--land', '--land-near'].forEach((name, k) => {
    root.style.setProperty(name, mix(from[k + 1] as string, to[k + 1] as string, t));
  });
  // Looking south over the water: the sun rises on the left and sets on the right
  root.style.setProperty('--sun-x', `${(450 + (hourAngle / 100) * 390).toFixed(1)}px`);
  // Its height is eased toward noon so it never climbs behind the lettering
  const climb = elevation > 0 ? 116 * (1 - Math.exp(-elevation / 26)) : elevation * 6;
  root.style.setProperty('--sun-y', `${(380 - climb).toFixed(1)}px`);
  root.style.setProperty('--stars', String(Math.min(1, Math.max(0, (-elevation - 5) / 10))));
  root.style.setProperty('--glint', String(Math.min(0.85, Math.max(0, (elevation + 3) / 9))));
}

const clock = (date: Date, timeZone?: string) =>
  new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone }).format(date);

/** How far Nafi's clock is from the visitor's, in words. */
function clockGap(now: Date) {
  const wall = (timeZone?: string) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
    }).formatToParts(now);
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  };
  const minutes = Math.round((wall(TIME_ZONE) - wall()) / 60000);
  if (minutes === 0) return 'the same time as you';
  const hours = Math.abs(minutes) / 60;
  const amount = Number.isInteger(hours) ? String(hours) : hours.toFixed(2).replace(/0$/, '');
  return `${amount} ${hours === 1 ? 'hour' : 'hours'} ${minutes > 0 ? 'ahead of' : 'behind'} you`;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The Field Note the visitor was just reading, if they came from one. */
function previousPath() {
  try {
    const nav = (window as any).navigation;
    const url = nav?.entries()[nav.currentEntry.index - 1]?.url || document.referrer;
    if (!url) return '';
    const previous = new URL(url);
    return previous.origin === location.origin ? previous.pathname : '';
  } catch {
    return '';
  }
}

let teardown: (() => void) | undefined;
let registered = false;

export function initPostcard() {
  if (registered) return;
  registered = true;
  // The site's client router keeps modules alive between pages
  document.addEventListener('astro:page-load', () => {
    teardown?.();
    teardown = mount();
  });
}

function mount() {
  const root = document.querySelector<HTMLElement>('[data-postcard]');
  if (!root) return undefined;

  const abort = new AbortController();
  const { signal } = abort;
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;

  const stage = find<HTMLElement>('[data-stage]');
  const card = find<HTMLElement>('[data-card]');
  const front = find<HTMLElement>('[data-front]');
  const back = find<HTMLElement>('[data-back]');
  const turn = find<HTMLButtonElement>('[data-turn]');
  const message = find<HTMLTextAreaElement>('[data-message]');
  const name = find<HTMLInputElement>('[data-name]');
  const starters = find<HTMLElement>('[data-starters]');
  const slot = find<HTMLElement>('[data-slot]');
  const slotStamp = find<HTMLElement>('[data-slot-stamp]');
  const subjectText = find<HTMLElement>('span[data-subject]');
  const noteSelect = find<HTMLSelectElement>('[data-note]');
  const post = find<HTMLElement>('[data-post]');
  const status = find<HTMLElement>('[data-status]');
  const mailLink = find<HTMLAnchorElement>('[data-send="mail"]');
  const gmailLink = find<HTMLAnchorElement>('[data-send="gmail"]');
  const ripples = find<SVGGElement>('[data-ripples]');
  const lake = find<SVGSVGElement>('[data-lake]');
  const radios = [...root.querySelectorAll<HTMLInputElement>('input[name="pc-topic"]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let isBack = false;
  let flight: Animation | undefined;

  /* Clock and sky */
  const tick = () => {
    const now = new Date();
    paintSky(root, now);
    find('[data-card-time]').textContent = clock(now, TIME_ZONE);
    const line = document.querySelector('[data-clock]');
    if (line) line.textContent = `It's ${clock(now, TIME_ZONE)} here, ${clockGap(now)}.`;
  };
  tick();
  const timer = setInterval(tick, 30000);
  root.hidden = false;

  /* Turning the card */
  const flip = (toBack: boolean, options: { focus?: boolean; animate?: boolean } = {}) => {
    const { focus = true, animate = true } = options;
    isBack = toBack;
    card.classList.toggle('no-motion', !animate);
    card.classList.toggle('is-back', toBack);
    front.inert = toBack;
    back.inert = !toBack;
    post.hidden = !toBack;
    if (!toBack) status.textContent = '';
    if (focus) (toBack ? message : turn).focus({ preventScroll: true });
  };
  /** Scrolls the card back into view if its top is off screen. Returns whether it had to. */
  const reveal = () => {
    const { top } = stage.getBoundingClientRect();
    if (top >= 0 && top < innerHeight * 0.5) return false;
    stage.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
    return true;
  };
  turn.addEventListener('click', () => {
    flip(true);
    reveal();
  }, { signal });
  find('[data-turn-back]').addEventListener('click', () => flip(false), { signal });

  /* The note itself */
  const topic = () => radios.find((radio) => radio.checked);
  const noteTitle = () => (noteSelect.value ? noteSelect.selectedOptions[0].text : '');
  const subject = () => {
    const chosen = topic();
    if (chosen?.value === 'note' && noteTitle()) return `About "${noteTitle()}"`;
    return chosen?.dataset.subject ?? 'Hello';
  };
  const letter = () =>
    ['Hi Nafi,', message.value.trim(), name.value.trim()].filter(Boolean).join('\n\n');

  const refresh = () => {
    const chosen = topic();
    const aboutNote = chosen?.value === 'note';
    noteSelect.hidden = !aboutNote;
    subjectText.hidden = aboutNote;
    subjectText.textContent = chosen ? subject() : 'Anything. A stamp fills this in.';
    starters.hidden = !chosen || message.value.length > 0;

    const body = encodeURIComponent(letter().replace(/\n/g, '\r\n'));
    const title = encodeURIComponent(subject());
    mailLink.href = `mailto:${EMAIL}?subject=${title}&body=${body}`;
    gmailLink.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(EMAIL)}&su=${title}&body=${body}`;
    slot.classList.remove('is-marked');
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({
        topic: chosen?.value, note: noteSelect.value, message: message.value, name: name.value
      }));
    } catch { /* Private windows can refuse storage. The card still works. */ }
  };

  const showStarters = () => {
    const lines: string[] = JSON.parse(topic()?.dataset.starters ?? '[]');
    starters.replaceChildren(...lines.map((line) => {
      const button = message.ownerDocument.createElement('button');
      button.type = 'button';
      button.textContent = `${line.trim()}…`;
      // Scoped styles match on the attribute Astro gives every element in the component
      for (const attr of starters.attributes) if (attr.name.startsWith('data-astro-cid')) button.setAttribute(attr.name, '');
      button.addEventListener('click', () => {
        message.value = line;
        refresh();
        message.focus({ preventScroll: true });
        message.setSelectionRange(line.length, line.length);
      });
      return button;
    }));
  };

  /* Stamps */
  const stampOf = (radio: HTMLInputElement) => radio.parentElement!.querySelector<HTMLElement>('[data-stamp]')!;
  const placeStamp = (radio: HTMLInputElement) => slotStamp.replaceChildren(stampOf(radio).cloneNode(true));

  // Where the slot will be once the card lies flat, whatever it is doing now
  const slotRect = () => {
    const box = stage.getBoundingClientRect();
    let x = 0;
    let y = 0;
    for (let el: HTMLElement | null = slot; el && el !== card; el = el.offsetParent as HTMLElement | null) {
      x += el.offsetLeft;
      y += el.offsetTop;
    }
    return { left: box.left + x, top: box.top + y };
  };

  const fly = (radio: HTMLInputElement, origin: { left: number; top: number }, wasBack: boolean) => {
    flight?.cancel();
    // A stamp cannot fly to a card that is itself scrolling into view
    if (reveal() || reduced.matches) return placeStamp(radio);
    slotStamp.replaceChildren();
    const traveller = stampOf(radio).cloneNode(true) as HTMLElement;
    const holder = document.createElement('div');
    holder.className = 'pc-flying';
    holder.append(traveller);
    const target = slotRect();
    Object.assign(holder.style, { left: `${target.left}px`, top: `${target.top}px`, transformOrigin: '0 0' });
    document.body.append(holder);
    const dx = origin.left - target.left;
    const dy = origin.top - target.top;
    const animation = holder.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(1)` },
        { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 50}px) scale(1.5) rotate(-7deg)`, offset: 0.55 },
        { transform: 'translate(0, 0) scale(1.25, 1.2) rotate(1.5deg)' }
      ],
      { duration: 560, delay: wasBack ? 0 : 260, easing: EASE, fill: 'both' }
    );
    flight = animation;
    animation.onfinish = () => {
      holder.remove();
      placeStamp(radio);
    };
    animation.oncancel = () => holder.remove();
  };

  const choose = (radio: HTMLInputElement, origin?: { left: number; top: number }) => {
    radio.checked = true;
    const from = origin ?? stampOf(radio).getBoundingClientRect();
    const wasBack = isBack;
    // Keep focus on the stamps so arrow keys can carry on through them
    if (!wasBack) flip(true, { focus: false });
    fly(radio, from, wasBack);
    showStarters();
    refresh();
    status.textContent = '';
  };

  radios.forEach((radio) => {
    radio.addEventListener('change', () => choose(radio), { signal });

    // With a mouse or pen, stamps can also be dragged onto the card
    const choice = radio.parentElement as HTMLElement;
    choice.addEventListener('dragstart', (event) => event.preventDefault(), { signal });
    choice.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      const home = stampOf(radio).getBoundingClientRect();
      const grab = { x: event.clientX, y: event.clientY };
      const drag = new AbortController();
      let holder: HTMLElement | undefined;

      const move = (e: PointerEvent) => {
        const dx = e.clientX - grab.x;
        const dy = e.clientY - grab.y;
        if (!holder) {
          if (Math.hypot(dx, dy) < 6) return;
          holder = document.createElement('div');
          holder.className = 'pc-flying';
          holder.append(stampOf(radio).cloneNode(true));
          Object.assign(holder.style, { left: `${home.left}px`, top: `${home.top}px` });
          document.body.append(holder);
          if (!isBack) flip(true, { focus: false });
          slot.classList.add('is-target');
        }
        holder.style.transform = `translate(${dx}px, ${dy}px) rotate(-4deg) scale(1.12)`;
      };
      const finish = (e: PointerEvent) => {
        drag.abort();
        slot.classList.remove('is-target');
        if (!holder) return;
        const dropped = holder.getBoundingClientRect();
        holder.remove();
        // The click that follows a drag would otherwise pick the stamp under the cursor
        const swallow = (click: Event) => { click.preventDefault(); click.stopPropagation(); };
        window.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', swallow, true), 0);
        const box = stage.getBoundingClientRect();
        const onCard = e.clientX > box.left && e.clientX < box.right && e.clientY > box.top && e.clientY < box.bottom;
        if (e.type === 'pointerup' && onCard) choose(radio, dropped);
      };
      const options = { signal: drag.signal };
      window.addEventListener('pointermove', move, options);
      window.addEventListener('pointerup', finish, options);
      window.addEventListener('pointercancel', finish, options);
    }, { signal });
  });

  message.addEventListener('input', refresh, { signal });
  name.addEventListener('input', refresh, { signal });
  noteSelect.addEventListener('change', refresh, { signal });
  // Typing to search the list must not trigger the site's one-letter shortcuts
  noteSelect.addEventListener('keydown', (event) => event.stopPropagation(), { signal });

  /* Posting */
  const postmark = () => {
    const now = new Date();
    find('[data-mark-day]').textContent = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(now).toUpperCase();
    find('[data-mark-time]').textContent = clock(now).replace(/\s/g, ' ');
    slot.classList.add('is-marked');
    if (reduced.matches) return;
    find('.postmark').animate(
      [
        { transform: 'rotate(-16deg) scale(1.7)', opacity: 0 },
        { transform: 'rotate(-9deg) scale(0.96)', opacity: 1, offset: 0.7 },
        { transform: 'rotate(-9deg) scale(1)', opacity: 0.88 }
      ],
      { duration: 300, easing: 'ease-in' }
    );
    card.animate([{ translate: '0 0' }, { translate: '0 4px' }, { translate: '0 0' }], { duration: 190, delay: 200, easing: 'ease-out' });
  };

  mailLink.addEventListener('click', () => {
    postmark();
    status.textContent = mailLink.href.length > MAILTO_LIMIT
      ? 'This is a long note, and some email apps cut those short. If yours does, copy the note and paste it in.'
      : 'Your email app should be opening with the note filled in. Press send there. If nothing opened, use Gmail or copy the note.';
  }, { signal });
  gmailLink.addEventListener('click', () => {
    postmark();
    status.textContent = 'Gmail is opening in a new tab with the note filled in. Press send there.';
  }, { signal });
  find('[data-copy]').addEventListener('click', async () => {
    if (!message.value.trim()) {
      status.textContent = 'There is nothing to copy yet. Write a line first.';
      message.focus();
      return;
    }
    const copied = await copyText(letter());
    if (copied) postmark();
    status.textContent = copied
      ? `Copied. Paste it into an email to ${EMAIL}, or a LinkedIn message.`
      : 'This browser blocked copying. Select the text on the card instead.';
  }, { signal });

  document.querySelectorAll<HTMLButtonElement>('[data-copy-email]').forEach((button) => {
    let reset: ReturnType<typeof setTimeout>;
    button.addEventListener('click', async () => {
      button.textContent = (await copyText(EMAIL)) ? 'Copied' : 'Select it to copy';
      clearTimeout(reset);
      reset = setTimeout(() => { button.textContent = 'Copy'; }, 2200);
    }, { signal });
  });

  /* The picture leans toward the pointer, and the water answers it */
  let lastRipple = 0;
  front.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || reduced.matches || isBack) return;
    const box = stage.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = ((event.clientY - box.top) / box.height) * 2 - 1;
    card.classList.remove('no-motion');
    card.style.setProperty('--tilt-y', `${(x * 3.5).toFixed(2)}deg`);
    card.style.setProperty('--tilt-x', `${(-y * 2.5).toFixed(2)}deg`);
    card.style.setProperty('--px', x.toFixed(3));
    card.style.setProperty('--py', y.toFixed(3));

    const matrix = lake.getScreenCTM();
    if (!matrix || event.timeStamp - lastRipple < 130) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    if (point.y < 392) return;
    lastRipple = event.timeStamp;
    const depth = (point.y - 380) / 220;
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    const radius = 26 + depth * 62;
    for (const [key, value] of Object.entries({
      cx: point.x, cy: point.y, rx: radius, ry: radius * 0.24, fill: 'none', stroke: '#fff3dc', 'stroke-width': 1.6
    })) ring.setAttribute(key, String(value));
    ring.style.transformBox = 'fill-box';
    ring.style.transformOrigin = 'center';
    ripples.append(ring);
    ring.animate(
      [{ transform: 'scale(0.1)', opacity: 0.75 }, { transform: 'scale(1)', opacity: 0 }],
      { duration: 1500, easing: 'ease-out' }
    ).onfinish = () => ring.remove();
  }, { signal });
  front.addEventListener('pointerleave', () => {
    for (const key of ['--tilt-x', '--tilt-y', '--px', '--py']) card.style.removeProperty(key);
  }, { signal });

  /* Pick up where the visitor left off, or from the note they were just reading */
  const select = (id: string | undefined) => {
    const radio = radios.find((item) => item.value === id);
    if (!radio) return false;
    radio.checked = true;
    placeStamp(radio);
    showStarters();
    return true;
  };
  const hasNote = (slug: string) => [...noteSelect.options].some((option) => slug && option.value === slug);

  let draft: { topic?: string; note?: string; message?: string; name?: string } = {};
  try { draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') ?? {}; } catch { /* start fresh */ }
  message.value = draft.message ?? '';
  name.value = draft.name ?? '';
  // Browsers can restore an old choice on reload, so clear it before applying ours
  radios.forEach((radio) => { radio.checked = false; });
  noteSelect.value = '';

  const query = new URLSearchParams(location.search);
  const cameFrom = previousPath().match(/^\/field-notes\/([^/]+)\/?$/)?.[1] ?? '';
  if (message.value.trim()) {
    if (draft.note && hasNote(draft.note)) noteSelect.value = draft.note;
    select(draft.topic);
    flip(true, { focus: false, animate: false });
    status.textContent = 'Your unfinished note is still here.';
  } else if (hasNote(query.get('note') ?? '')) {
    noteSelect.value = query.get('note')!;
    select('note');
  } else if (query.has('about') && select(query.get('about')!)) {
    // Links such as /connect/?about=cricket arrive with the stamp already on
  } else if (hasNote(cameFrom)) {
    noteSelect.value = cameFrom;
    select('note');
    status.textContent = `This card is already stamped for the note you were just reading, "${noteTitle()}".`;
  }
  refresh();

  return () => {
    abort.abort();
    clearInterval(timer);
    flight?.cancel();
    document.querySelectorAll('.pc-flying').forEach((el) => el.remove());
  };
}
