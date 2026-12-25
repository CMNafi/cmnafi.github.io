/**
 * Stop 4, Field Notes: a city at night where every tower is a book. The front row are the notes you
 * can pick, the rows behind are the other books I have written about. The ribbon keeps the place.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, Vector3
} from 'three';
import { merge, randomFrom } from '../../f1-data/scene/shapes.ts';
import { glide, picture, plinth, SANS, SERIF, type Pen, type Piece } from './kit.ts';

const COVERS = ['#1b3f99', '#7f1a35', '#0f5a5c', '#b5521e', '#3b2f83', '#8c6a12', '#17325f', '#5b1f49', '#1f6a4b', '#34507f'];
const FRONT = [40, 34, 43, 32, 37, 30], WIDTHS = [13, 14, 13, 13.5, 14, 13], DEPTH = 17;

/** One book spine: a band at both ends, the title reading downwards, and lit windows down the edges. */
function spine(pen: Pen, x: number, w: number, h: number, title: string, cover: string, random: () => number, bold: boolean) {
  pen.save();
  pen.translate(x, 0);
  pen.beginPath(); pen.rect(0, 0, w, h); pen.clip();
  pen.fillStyle = cover; pen.fillRect(0, 0, w, h);
  const round = pen.createLinearGradient(0, 0, w, 0); round.addColorStop(0, 'rgba(2,6,18,.5)'); round.addColorStop(0.22, 'rgba(255,255,255,.07)'); round.addColorStop(0.6, 'rgba(255,255,255,0)'); round.addColorStop(1, 'rgba(2,6,18,.55)');
  pen.fillStyle = round; pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255,232,186,.85)';
  for (const y of [h * 0.045, h * 0.062, h * 0.925, h * 0.942]) pen.fillRect(0, y, w, Math.max(2, h * 0.005));
  const pane = w * 0.052, gap = h * 0.0235;
  for (const side of [0.055, 0.135, 0.81, 0.89]) for (let y = h * 0.095; y < h * 0.90; y += gap) {
    const on = random();
    pen.fillStyle = on < 0.42 ? '#ffe2ab' : on < 0.52 ? '#a9ccff' : 'rgba(3,8,22,.5)';
    pen.globalAlpha = on < 0.52 ? 0.45 + random() * 0.55 : 1;
    pen.fillRect(w * side, y, pane, gap * 0.56);
  }
  pen.globalAlpha = 1;
  pen.translate(w * 0.5, h * 0.09); pen.rotate(Math.PI / 2);
  pen.fillStyle = '#fff8ea'; pen.textBaseline = 'middle'; pen.textAlign = 'left';
  const font = (px: number) => `${bold ? 800 : 700} ${px}px ${bold ? SANS : SERIF}`;
  // On one line, two or three: whichever gives the largest letters.
  const words = title.split(' ');
  let best = { size: 0, rows: [title] };
  for (const count of [1, 2, 3]) {
    pen.font = font(100);
    const long = pen.measureText(title).width / count, rows = [''];
    for (const word of words) { const last = rows.length - 1, longer = `${rows[last]} ${word}`.trim(); if (rows[last] && rows.length < count && pen.measureText(longer).width > long * 1.12) rows.push(word); else rows[last] = longer; }
    const size = Math.min(w * [0.44, 0.27, 0.19][count - 1], 100 * h * 0.72 / Math.max(...rows.map(row => pen.measureText(row).width)));
    if (size > best.size * 1.08) best = { size, rows };
  }
  pen.font = font(best.size);
  best.rows.forEach((row, i) => pen.fillText(row, 0, ((best.rows.length - 1) / 2 - i) * -best.size * 1.12));
  pen.restore();
}

export function buildShelf(picks: string[], books: string[]): Piece {
  const group = new Group(), random = randomFrom(23);
  group.add(plinth(136, 66, 0, -20, 0.7));

  // The sides of the towers: rows of windows, some of them lit.
  const panes = picture(256, 256), glow = picture(256, 256);
  for (const [canvas, back, dark] of [[panes, '#ffffff', '#5c6c92'], [glow, '#000000', '#000000']] as const) {
    const pick = randomFrom(5);
    canvas.paint((pen, w, h) => { pen.fillStyle = back; pen.fillRect(0, 0, w, h); for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { const on = pick(); pen.fillStyle = on < 0.34 ? (on < 0.27 ? '#ffdf9f' : '#a9ccff') : dark; pen.globalAlpha = on < 0.34 ? 0.4 + on * 1.6 : 1; pen.fillRect(x * 32 + 8, y * 32 + 7, 14, 18); pen.globalAlpha = 1; } });
    canvas.texture.wrapS = canvas.texture.wrapT = RepeatWrapping;
  }
  const wallLook = new MeshStandardMaterial({ map: panes.texture, emissiveMap: glow.texture, emissive: '#ffffff', emissiveIntensity: 0.8, vertexColors: true, roughness: 0.85 });
  const sides = (w: number, h: number, d: number, x: number, z: number, colour: string) => {
    const shape = new BoxGeometry(w, h, d).toNonIndexed(), uv = shape.getAttribute('uv'), normal = shape.getAttribute('normal'), tint = new Float32Array(uv.count * 3), cover = new Color(colour), cream = new Color('#d9ceb2');
    for (let i = 0; i < uv.count; i++) {
      const top = Math.abs(normal.getY(i)) > 0.5, across = Math.abs(normal.getX(i)) > 0.5 ? d : w, c = top ? cream : cover;
      uv.setXY(i, top ? 0.01 : uv.getX(i) * across / 16, top ? 0.01 : uv.getY(i) * h / 16);
      tint.set([c.r, c.g, c.b], i * 3);
    }
    shape.setAttribute('color', new BufferAttribute(tint, 3));
    return shape.translate(x, h / 2 + 0.4, z);
  };
  const face = (w: number, h: number, x: number, z: number, from: number, to: number) => {
    const shape: BufferGeometry = new PlaneGeometry(w, h).toNonIndexed(), uv = shape.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, from + (to - from) * uv.getX(i));
    return shape.translate(x, h / 2 + 0.4, z + 0.06);
  };
  const printed = (canvas: ReturnType<typeof picture>) => new MeshStandardMaterial({ map: canvas.texture, emissiveMap: canvas.texture, emissive: '#ffffff', emissiveIntensity: 0.62, roughness: 0.8 });

  /* The front row: the six notes, each of which can step forward */
  const fronts = picture(1680, 860), column = 1680 / picks.length;
  fronts.paint((pen, _, h) => picks.forEach((title, i) => spine(pen, i * column, column, h, title, COVERS[i], random, true)));
  const row = picks.map((_, i) => {
    const w = WIDTHS[i], h = FRONT[i], x = (i - (picks.length - 1) / 2) * 17.2, tower = new Group();
    const cover = printed(fronts), body = wallLook.clone();
    tower.add(new Mesh(sides(w, h, DEPTH, 0, -DEPTH / 2, COVERS[i]), body), new Mesh(face(w, h, 0, 0, i / picks.length, (i + 1) / picks.length), cover));
    tower.position.set(x, 0, 0);
    group.add(tower);
    return { tower, x, w, h, cover, body, out: 0 };
  });

  /* The rows behind */
  const shown = books.slice(0, 18), backs = picture(2048, 1024), narrow = 2048 / shown.length, skins: BufferGeometry[] = [], labels: BufferGeometry[] = [];
  backs.paint((pen, _, h) => shown.forEach((title, i) => spine(pen, i * narrow, narrow, h, title, COVERS[(i * 7 + 3) % COVERS.length], random, false)));
  shown.forEach((_, i) => {
    const far = i % 2, w = 9.5 + random() * 3, h = (far ? 58 : 47) + random() * 15, x = (i - (shown.length - 1) / 2) * 7.05 + (random() - 0.5) * 2, z = far ? -44 : -25;
    skins.push(sides(w, h, 13, x, z - 6.5, COVERS[(i * 7 + 3) % COVERS.length])); labels.push(face(w, h, x, z, i / shown.length, (i + 1) / shown.length));
  });
  const dim = printed(backs);
  dim.emissiveIntensity = 0.4;
  group.add(new Mesh(merge(skins), wallLook), new Mesh(merge(labels), dim));

  let chosen = 0;
  return {
    group, onMap: { size: 1.05, turn: true, move: [34, 11] }, top: new Vector3(0, 66, -30),
    ribbon(choice) {
      const i = Math.max(0, choice), { x, w, h } = row[i], hang = x + w * 0.30, z = 7.4, out: [number, number, number] = [0, 0.05, 1];
      return [
        { at: [-74, 6, 44], face: [0.4, 0.4, 0.8], s: 0, half: 0.9, loose: 0.6, every: 1.8 }, { at: [-70 + (x + 43) * 0.32, 22, 32], face: [0.3, 0.6, 0.8], s: 0, half: 1.1, loose: 0.4, every: 1.8 },
        { at: [hang - 15, h + 9, 14], face: [0.2, 0.8, 0.6], s: 0, half: 1.15, loose: 0.25, every: 1.4 }, { at: [hang - 3, h + 7.2, 1.5], face: [0, 0.9, 0.5], s: 0, half: 1.15, loose: 0.1, every: 0.9 }, { at: [hang, h + 1.6, z - 1.2], face: [0, 0.9, 0.5], s: 0, half: 1.15, every: 0.5 },
        { at: [hang, h - 1.6, z + 1.0], face: out, s: 0, half: 1.15, every: 0.6 }, { at: [hang, h * 0.60, z + 1.0], face: out, s: 0, half: 1.15, every: 1.4 }, { at: [hang + 0.3, h * 0.30, z + 1.8], face: [0, 0.2, 1], s: 0, half: 1.1, loose: 0.1, every: 0.8 },
        { at: [hang + 6, 5.5, 18], face: [-0.2, 0.7, 0.7], s: 0, half: 1.05, loose: 0.3, every: 1 }, { at: [40 + x * 0.25, 5.5, 34], face: [-0.2, 0.6, 0.8], s: 0, half: 0.95, loose: 0.5, every: 1.8 }, { at: [74, 5, 44], face: [-0.4, 0.4, 0.8], s: 0, half: 0.85, loose: 0.6, every: 1.8 }
      ];
    },
    choose(index) { chosen = Math.max(0, index); },
    update({ dt, still, here }) {
      row.forEach((book, i) => {
        const on = i === chosen && here;
        book.out = glide(book.out, on ? 1 : 0, 3.2, dt, still);
        book.tower.position.z = book.out * 7.4;
        book.cover.emissiveIntensity = (here ? 0.42 : 0.62) + book.out * 0.55;
        book.body.emissiveIntensity = 0.7 + book.out * 0.4;
      });
    }
  };
}
