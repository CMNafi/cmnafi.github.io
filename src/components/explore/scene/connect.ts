/**
 * Stop 8, Connect: the finish straight, with the postcard from the Connect page hung over the road.
 * The picture and the stamps are the same drawings that page uses. Pick a stamp and the card turns
 * over to its writing side. The end of the ribbon is the string that holds it.
 */
import {
  BufferGeometry, Color, CylinderGeometry, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PlaneGeometry, SphereGeometry, Vector3
} from 'three';
import type { Point } from '../../f1-data/scene/shapes.ts';
import { box, paint, painted, picture, SANS, SERIF, wrapped, type Pen, type Piece } from './kit.ts';

const WIDE = 29, TALL = 19.4, LIFT = 9.4, W = 1500, H = 1004, POST = 15.6;

/** The drawings, taken out of the page itself. Astro puts them there from the Connect components. */
export interface CardArt { lake: SVGElement | null; stamps: (SVGElement | null)[] }

/** The colours the Connect page uses for a sky just after sunset. */
const DUSK = `.sky-top{stop-color:#1f3358}.sky-mid{stop-color:#6d5470}.sky-low{stop-color:#dc8b5f}.stars{fill:#fdf6e3;opacity:.28}.sun{transform:translate(585px,366px)}.shore{fill:#1c2032;opacity:.8}.land{fill:#1c2032;opacity:.92}.near{fill:#0a0e18}
.reeds{fill:none;stroke:#0a0e18;stroke-width:3;stroke-linecap:round}.legs{fill:none;stroke:#0a0e18;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}.glints{fill:#fff0cd;opacity:.55;transform:translateX(585px)}`;

/** Turn a drawing in the page into a picture. */
function photograph(svg: SVGElement, width: number, height: number, style = '') {
  const copy = svg.cloneNode(true) as SVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(width)); copy.setAttribute('height', String(height));
  if (style) { const sheet = document.createElementNS('http://www.w3.org/2000/svg', 'style'); sheet.textContent = style; copy.prepend(sheet); }
  const image = new Image(width, height);
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  return image.decode().then(() => image, () => null);
}

const PAPER = '#faf6ee', PEN = '#26211c', SOFT = '#6b6156';

function drawFront(pen: Pen, lake: HTMLImageElement | null) {
  pen.fillStyle = PAPER; pen.fillRect(0, 0, W, H);
  pen.save(); pen.beginPath(); pen.rect(42, 42, W - 84, H - 84); pen.clip();
  if (lake) { const scale = Math.max((W - 84) / 900, (H - 84) / 600); pen.drawImage(lake, 42 + (W - 84 - 900 * scale) / 2, 42 + (H - 84 - 600 * scale) / 2, 900 * scale, 600 * scale); }
  else { const sky = pen.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1f3358'); sky.addColorStop(0.62, '#dc8b5f'); sky.addColorStop(0.63, '#1c2032'); sky.addColorStop(1, '#0a0e18'); pen.fillStyle = sky; pen.fillRect(0, 0, W, H); }
  pen.fillStyle = '#fff8ea'; pen.textBaseline = 'alphabetic'; pen.textAlign = 'left'; pen.shadowColor = 'rgba(10,20,40,.5)'; pen.shadowBlur = 26;
  pen.font = `italic 400 66px ${SERIF}`; pen.fillText('Greetings from', 104, 158);
  pen.font = `400 212px ${SERIF}`; pen.fillText('Land O’ Lakes', 92, 356);
  pen.restore();
}

function drawBack(pen: Pen, stamp: HTMLImageElement | null, about: string, opening: string) {
  pen.fillStyle = PAPER; pen.fillRect(0, 0, W, H);
  const middle = 870, line = 84;
  pen.fillStyle = '#ddd3c2'; pen.fillRect(middle, 70, 4, H - 140);
  pen.fillStyle = PEN; pen.textBaseline = 'alphabetic'; pen.textAlign = 'left';
  pen.font = `italic 400 70px ${SERIF}`; pen.fillText('Hi Nafi,', 80, 172);
  pen.font = `400 66px ${SERIF}`;
  const rows = wrapped(pen, opening, middle - 170);
  pen.fillStyle = '#e4dbca'; for (let i = 0; i < 8; i++) pen.fillRect(80, 278 + i * line, middle - 150, 3);
  pen.fillStyle = PEN; rows.forEach((row, i) => pen.fillText(row, 80, 262 + i * line));

  // The stamp, with its toothed edge, and a postmark across it.
  const w = 232, h = 290, x = W - 78 - w, y = 74;
  pen.save(); pen.translate(x + w / 2, y + h / 2); pen.rotate(0.03); pen.translate(-w / 2, -h / 2);
  pen.fillStyle = '#fffdf6'; pen.shadowColor = 'rgba(60,45,25,.45)'; pen.shadowBlur = 12; pen.fillRect(0, 0, w, h); pen.shadowBlur = 0;
  pen.fillStyle = PAPER; const tooth = 7.2; for (let i = 0; i <= 11; i++) for (const top of [0, h]) { pen.beginPath(); pen.arc(i * w / 11, top, tooth, 0, 7); pen.fill(); } for (let i = 0; i <= 14; i++) for (const side of [0, w]) { pen.beginPath(); pen.arc(side, i * h / 14, tooth, 0, 7); pen.fill(); }
  if (stamp) pen.drawImage(stamp, 20, 20, w - 40, h - 40);
  pen.restore();
  pen.strokeStyle = 'rgba(43,63,102,.72)'; pen.lineWidth = 6;
  for (const r of [78, 46]) { pen.beginPath(); pen.arc(x - 66, y + 146, r, 0, 7); pen.stroke(); }
  for (let i = 0; i < 4; i++) { pen.beginPath(); for (let k = 0; k <= 40; k++) { const px = x + 16 + k * 4.4, py = y + 104 + i * 27 + Math.sin(k * 0.55) * 8; if (k) pen.lineTo(px, py); else pen.moveTo(px, py); } pen.stroke(); }

  pen.fillStyle = PEN; pen.font = `400 54px ${SERIF}`;
  ['C M Nafi', 'Land O’ Lakes', 'Florida'].forEach((text, i) => { pen.fillText(text, middle + 62, 516 + i * 100); pen.fillStyle = '#ddd3c2'; pen.fillRect(middle + 62, 534 + i * 100, W - middle - 140, 3); pen.fillStyle = PEN; });
  pen.fillStyle = SOFT; pen.font = `600 34px ${SANS}`; pen.fillText('About', middle + 62, 862);
  pen.fillStyle = PEN; pen.font = `400 48px ${SERIF}`; pen.fillText(about, middle + 62, 918);
}

export function buildCard(stamps: { label: string; plain: string }[], art: CardArt): Piece & { setLights(on: number): void } {
  const group = new Group(), hung = new Group(), card = new Group();
  const top = LIFT + TALL;

  // A frame over the road, wide enough for the barriers.
  const post = (x: number): [BufferGeometry, string][] => [
    ...[[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].map(([dx, dz]): [BufferGeometry, string] => [box(0.32, top + 3.4, 0.32, x + dx, (top + 3.4) / 2, dz), '#3a5597']),
    ...Array.from({ length: 12 }, (_, i): [BufferGeometry, string] => [box(1.9, 0.18, 1.9, x, 1.4 + i * 2.6, 0), '#2a4180'])
  ];
  group.add(new Mesh(painted([
    ...post(-POST), ...post(POST), [box(POST * 2 + 3, 0.5, 0.5, 0, top + 2.9, 0.75), '#3a5597'], [box(POST * 2 + 3, 0.5, 0.5, 0, top + 2.9, -0.75), '#3a5597'],
    ...Array.from({ length: 13 }, (_, i): [BufferGeometry, string] => [box(0.2, 0.2, 1.6, -POST + 0.6 + i * 2.52, top + 2.9, 0), '#2a4180']), [box(POST * 2, 0.7, 0.6, 0, 6.15, 0), '#2a4180']
  ]), paint({ roughness: 0.6, metalness: 0.2 })));

  /* Five red lights under it, on the bar across the road */
  const lampAt = (i: number) => (i - 2) * 2.5, spot = new Object3D();
  group.add(new Mesh(painted(Array.from({ length: 5 }, (_, i): [BufferGeometry, string][] => [[box(1.7, 2.5, 0.9, lampAt(i), 6.2, 0.25), '#0b1226'], [new CylinderGeometry(0.72, 0.72, 0.5, 22, 1, true, 0, Math.PI).rotateX(Math.PI / 2).translate(lampAt(i), 6.25, 0.8), '#1a2542']]).flat()), paint({ side: 2 })));
  const lamps = new InstancedMesh(new SphereGeometry(0.62, 20, 12).scale(1, 1, 0.45), new MeshBasicMaterial({ toneMapped: false }), 5);
  for (let i = 0; i < 5; i++) { spot.position.set(lampAt(i), 6.2, 0.72); spot.updateMatrix(); lamps.setMatrixAt(i, spot.matrix); }
  group.add(lamps);
  let lit5 = -1;
  const setLights = (on: number) => {
    if (on === lit5) return;
    lit5 = on;
    for (let i = 0; i < 5; i++) lamps.setColorAt(i, i < on ? new Color('#ff1f38').multiplyScalar(2.1) : new Color('#33121b'));
    lamps.instanceColor!.needsUpdate = true;
  };
  setLights(5);

  /* The card: a picture on one side, writing on the other */
  const front = picture(W, H), back = picture(W, H), face = (print: typeof front) => new MeshStandardMaterial({ map: print.texture, emissiveMap: print.texture, emissive: '#ffffff', emissiveIntensity: 0.72, roughness: 0.9 });
  card.add(new Mesh(new PlaneGeometry(WIDE, TALL).translate(0, 0, 0.09), face(front)), new Mesh(new PlaneGeometry(WIDE, TALL).translate(0, 0, 0.09).rotateY(Math.PI), face(back)), new Mesh(painted([[box(WIDE, TALL, 0.16), '#e9dfcb']]), paint()));
  card.position.y = LIFT + TALL / 2;
  hung.add(card);
  group.add(hung);
  front.paint(pen => drawFront(pen, null));
  if (art.lake) void photograph(art.lake, 1800, 1200, DUSK).then(image => front.paint(pen => drawFront(pen, image)));
  const prints = art.stamps.map(svg => svg ? photograph(svg, 392, 504) : Promise.resolve(null));

  let chosen = -1, turned = 0, goal = 0, nudge = 0;
  const write = (index: number) => { back.paint(pen => drawBack(pen, null, stamps[index].label, stamps[index].plain)); void prints[index]?.then(image => { if (chosen === index && image) back.paint(pen => drawBack(pen, image, stamps[index].label, stamps[index].plain)); }); };
  write(0);

  return {
    group, setLights, onMap: { size: 2.6, turn: true, move: [46, -14] }, top: new Vector3(0, top + 6, 0),
    ribbon() {
      // Up to the bar, through a bow, and down again on the other side.
      const y = top + 3.6, z = 1.25, out: Point = [0, 0, 1], knot = { s: 0, half: 0.55, every: 0.35 };
      return [
        { ...knot, at: [-10.6, 4.6, 14], face: [0.55, 0.65, 0.5], half: 0.7, loose: 0.3, every: 0.7 }, { ...knot, at: [-13.4, 12, 8.6], face: [0.5, 0.35, 0.8], half: 0.7, loose: 0.2, every: 0.7 }, { ...knot, at: [-POST + 0.2, 22.5, 4], face: [0.25, 0.2, 1], half: 0.7, loose: 0.1, every: 0.8 }, { ...knot, at: [-POST + 2.6, y + 0.3, z], face: out, half: 0.62, every: 0.6 }, { ...knot, at: [-4.5, y, z], face: out, every: 0.7 },
        { ...knot, at: [0.1, y, z + 0.2], face: out }, { ...knot, at: [3.1, y + 2.0, z + 0.4], face: [0.1, 0.1, 1], half: 0.62 }, { ...knot, at: [4.9, y + 0.7, z + 0.7], face: [0.8, 0, 0.7], half: 0.62 }, { ...knot, at: [3.0, y - 0.9, z + 1.0], face: [0.1, -0.1, 1], half: 0.62 },
        { ...knot, at: [0, y, z + 0.6], face: out }, { ...knot, at: [-3.0, y - 0.9, z + 1.0], face: [-0.1, -0.1, 1], half: 0.62 }, { ...knot, at: [-4.9, y + 0.7, z + 0.7], face: [-0.8, 0, 0.7], half: 0.62 }, { ...knot, at: [-3.1, y + 2.0, z + 0.4], face: [-0.1, 0.1, 1], half: 0.62 },
        { ...knot, at: [-0.1, y, z + 0.8], face: out }, { ...knot, at: [4.5, y, z], face: out, every: 0.7 }, { ...knot, at: [POST - 2.2, y + 0.3, z - 0.4], face: out, half: 0.62, every: 0.6 }, { ...knot, at: [POST + 0.1, y - 3, -0.6], face: [0.7, 0, 0.7], half: 0.62, every: 0.6 },
        { ...knot, at: [POST - 1.5, 15, -8], face: [0.8, 0, 0.6], half: 0.7, loose: 0.2, every: 1 }, { ...knot, at: [POST - 5.2, 5.5, -19], face: [0.9, 0.1, 0.4], half: 0.7, loose: 0.4, every: 1.2 }
      ];
    },
    choose(index, still) {
      if (index === chosen) return;
      const before = chosen;
      chosen = index;
      if (index < 0) goal = 0;
      else { write(index); if (before < 0) goal = 1; else if (!still) nudge = 1; }
    },
    update({ time, dt, still, map }) {
      // Seen from above, on the map, it always shows the side with the picture.
      const pull = still ? 1 : 1 - Math.exp(-4.2 * dt);
      turned += ((map > 0.5 ? 0 : goal) - turned) * pull;
      nudge *= Math.exp(-3 * dt);
      const t = MathUtils.smootherstep(turned, 0, 1);
      card.rotation.y = t * Math.PI + (still ? 0 : Math.sin(time * 0.7) * 0.018 + Math.sin(time * 9) * nudge * 0.07);
      hung.rotation.x = still ? 0 : Math.sin(time * 0.9) * 0.004;
    }
  };
}
