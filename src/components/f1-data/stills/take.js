/**
 * Takes the still pictures again, for when the car, the light or a camera has changed.
 *
 * Nothing on the site loads this file. Run `npm run dev`, open the page in a wide window, paste all of
 * this into the browser's console, and then type one of these lines. The picture lands in your downloads.
 *
 *   on /play/f1-data/    await take('car')      await take('inside')     await take('corner')
 *                        await take('straight') await take('poster')     await take('poster-small')
 *                        await take('f1-data')
 *   on /explore/         await take('explore')
 *
 * The first six belong in this folder. For the first four, also copy the pins it prints into stills.ts.
 * The last two are the cards that show when somebody shares a link, and they belong in public/cards/.
 */
(() => {
  /** Size, how much of each side stays free of the car (in pixels), and what the page should be showing. */
  const middle = { left: 610, right: 610, top: 0, bottom: 60 }, spots = ['tyres', 'brakes', 'power', 'air', 'position', 'driver'], flaps = ['wings', 'flap', 'battery'];
  const pictures = {
    car: { w: 2000, h: 1250, cover: middle, stage: 'car', pins: spots },
    inside: { w: 2000, h: 1250, cover: middle, stage: 'car', xray: true, pins: spots },
    corner: { w: 2000, h: 1250, cover: middle, stage: 'car', wings: 'corner', time: 1.745, pins: flaps },
    straight: { w: 2000, h: 1250, cover: middle, stage: 'car', wings: 'straight', time: 1.745, pins: flaps },
    poster: { w: 1600, h: 1000, cover: { left: 729, right: 24, top: 66, bottom: 60 }, stage: 'intro' },
    'poster-small': { w: 780, h: 700, cover: { left: 0, right: 0, top: 90, bottom: 20 }, stage: 'intro' },
    'f1-data': { w: 1200, h: 630, cover: { left: 590, right: 10, top: 30, bottom: 20 }, stage: 'intro', card: { logo: 78, title: ['Where Does', 'F1 Data Go?'], from: 300, text: ['One locked tyre, followed through five rooms.'] } },
    explore: { w: 1200, h: 630, cover: { left: 415, right: 0, top: 24, bottom: 20 }, card: { logo: 58, title: ['The circuit'], from: 206, text: ['One lap through my story: nine corners,', 'eight stops, and one red ribbon.'] } }
  };

  /** Puts the F1 page into the right state. Returns a function that says where a part of the car is. */
  function f1({ w, h, cover, stage, xray = false, wings = 'lap', time }) {
    const { show, director } = window.f1data;
    show.paused = true;
    show.go('link'); show.go(stage);
    Object.assign(show, { xray, wings, spot: null, sensors: 0 });
    if (time !== undefined) show.time = time;
    director.setCover(cover); director.resize(w, h, 2); director.fly(true);
    for (let i = 0; i < 90; i++) director.frame(1 / 30, false);
    director.fly(true); director.frame(0.0001);
    return part => { const p = director.locate(part); return [+(p.x / w).toFixed(4), +(p.y / h).toFixed(4)]; };
  }

  /** Puts Explore at its first stop, seen from low beside the car. */
  function explore({ w, h, cover }) {
    const { tour, explorer } = window.circuit, view = explorer.views[0], was = { eye: view.eye.clone(), aim: view.aim.clone(), span: view.span, sway: view.sway };
    tour.setPaused(false); tour.home();
    view.eye.set(-551.44, 1.5, 83.94); view.aim.set(-540.43, 2.6, 80.76); view.span = 10.6; view.sway = 0;
    tour.visit(0);
    explorer.setCover(cover); explorer.resize(w, h, 2);
    for (let t = 0; t < 7; t += 1 / 30) { tour.tick(1 / 30); explorer.frame(1 / 30, false); }
    explorer.frame(0.0001);
    view.eye.copy(was.eye); view.aim.copy(was.aim); view.span = was.span; view.sway = was.sway;
  }

  /** The name, the title and the three colours, for a picture that travels on its own. */
  function letter(pen, w, h, { logo, title, from, text }) {
    const face = '"Segoe UI", system-ui, sans-serif', shade = pen.createLinearGradient(0, 0, w * 0.6, 0);
    shade.addColorStop(0, 'rgba(5,12,30,.86)'); shade.addColorStop(0.55, 'rgba(5,12,30,.5)'); shade.addColorStop(1, 'rgba(5,12,30,0)');
    pen.fillStyle = shade; pen.fillRect(0, 0, w, h);
    ['#f42c49', '#ffcb21', '#3186ff'].forEach((colour, i) => {
      const x = [0, 15, 27][i], wide = [11, 8, 7][i];
      pen.fillStyle = colour; pen.fillRect(i * w / 3, 0, w / 3 + 1, 8);
      pen.save(); pen.translate(64, logo); pen.scale(1.25, 1.25);
      pen.beginPath(); pen.moveTo(x, 24); pen.lineTo(x + 15, 0); pen.lineTo(x + 15 + wide, 0); pen.lineTo(x + wide, 24); pen.fill(); pen.restore();
    });
    pen.fillStyle = '#ffffff';
    pen.font = `italic 900 28px ${face}`; pen.fillText('CM NAFI', 140, logo + 25);
    pen.font = `900 84px ${face}`; pen.letterSpacing = '-1.8px'; title.forEach((line, i) => pen.fillText(line, 61, from + i * 92)); pen.letterSpacing = '0px';
    pen.font = `400 29px ${face}`; pen.fillStyle = '#cfdaee'; text.forEach((line, i) => pen.fillText(line, 64, from + (title.length - 1) * 92 + (title.length > 1 ? 64 : 52) + i * 38));
  }

  window.take = async name => {
    const picture = pictures[name], { w, h, card, pins } = picture, where = name === 'explore' ? explore(picture) : f1(picture);
    // The scene is drawn at twice the size and then made smaller, so the edges come out clean.
    const paper = Object.assign(document.createElement('canvas'), { width: w, height: h }), pen = paper.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(document.querySelector('canvas.scene'), 0, 0, w, h);
    if (card) letter(pen, w, h, card);
    if (pins) console.log(name, JSON.stringify(Object.fromEntries(pins.map(part => [part, where(part)]))));
    const file = await new Promise(done => paper.toBlob(done, card ? 'image/jpeg' : 'image/webp', card ? 0.86 : 0.82));
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: `${name}.${card ? 'jpg' : 'webp'}` });
    link.click();
    return `${link.download}, ${Math.round(file.size / 1024)} KB. Reload the page to get it back to normal.`;
  };
})();
