/**
 * Takes the still pictures again, for when a scene, the light or a camera has changed.
 *
 * Nothing on the site loads this file. Run `npm run dev`, open /play/there-and-back/ in a wide window,
 * paste all of this into the browser's console, and then type one of these lines. The picture lands in
 * your downloads.
 *
 *   await take('june-home')     the same for drive, ground, back and away, and for august
 *   await take('poster')        the picture behind the title
 *   await take('poster-small')  the same for phones
 *   await take('card')          shows when somebody shares a link. It belongs in public/cards/there-and-back.jpg
 *
 * All the others belong in this folder.
 */
(() => {
  /** The moment that shows each scene best: the same moments as pictureTime() in clock.ts. */
  const moments = { june: { home: 5.5, drive: 16.2, ground: 37.8, back: 44.8, away: 54.4 }, august: { home: 5.5, drive: 16.2, ground: 37.1, back: 42.6, away: 52.2 } };
  const pictures = {
    poster: { w: 1600, h: 1000, day: 'june', t: 2.5, cover: { left: 0.49, right: 0.01, top: 0.07, bottom: 0.13 } },
    'poster-small': { w: 780, h: 780, day: 'june', t: 2.5, cover: { left: 0, right: 0, top: 0.06, bottom: 0.06 } },
    card: { w: 1200, h: 630, day: 'june', t: 'top', cover: { left: 0.36, right: 0, top: 0.02, bottom: 0.02 }, card: true }
  };
  for (const day of ['june', 'august']) for (const scene of Object.keys(moments[day])) pictures[`${day}-${scene}`] = { w: 1600, h: 1000, day, t: moments[day][scene], cover: { left: 0.31, right: 0.01, top: 0.08, bottom: 0.2 } };

  /** The name, the title and the three colours, for a picture that travels on its own. */
  function letter(pen, w, h) {
    const face = '"Segoe UI", system-ui, sans-serif', shade = pen.createLinearGradient(0, 0, w * 0.62, 0);
    shade.addColorStop(0, 'rgba(5,12,30,.88)'); shade.addColorStop(0.55, 'rgba(5,12,30,.55)'); shade.addColorStop(1, 'rgba(5,12,30,0)');
    pen.fillStyle = shade; pen.fillRect(0, 0, w, h);
    ['#f42c49', '#ffcb21', '#3186ff'].forEach((colour, i) => {
      const x = [0, 15, 27][i], wide = [11, 8, 7][i];
      pen.fillStyle = colour; pen.fillRect(i * w / 3, 0, w / 3 + 1, 8);
      pen.save(); pen.translate(64, 78); pen.scale(1.25, 1.25);
      pen.beginPath(); pen.moveTo(x, 24); pen.lineTo(x + 15, 0); pen.lineTo(x + 15 + wide, 0); pen.lineTo(x + wide, 24); pen.fill(); pen.restore();
    });
    pen.fillStyle = '#ffffff';
    pen.font = `italic 900 28px ${face}`; pen.fillText('CM NAFI', 140, 103);
    pen.font = `900 92px ${face}`; pen.letterSpacing = '-2px'; ['There', 'and back'].forEach((line, i) => pen.fillText(line, 60, 306 + i * 96)); pen.letterSpacing = '0px';
    pen.font = `400 30px ${face}`; pen.fillStyle = '#cfdaee'; ['My two hundreds of 2026,', 'from packing the bag to putting it all back.'].forEach((line, i) => pen.fillText(line, 64, 468 + i * 40));
  }

  window.take = async name => {
    const { w, h, day, t, cover, card } = pictures[name], film = window.there?.film ?? window.film;
    // Drawn at twice the size and then made smaller, so the edges come out clean.
    film.resize(w, h, 2);
    film.draw(day, t === 'top' ? moments.june.ground : t, { cover });
    const paper = Object.assign(document.createElement('canvas'), { width: w, height: h }), pen = paper.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(film.renderer.domElement, 0, 0, w, h);
    if (card) letter(pen, w, h);
    const file = await new Promise(done => paper.toBlob(done, card ? 'image/jpeg' : 'image/webp', card ? 0.86 : 0.8)), full = `${card ? 'there-and-back' : name}.${card ? 'jpg' : 'webp'}`;
    if (window.keepStill) { await window.keepStill(full, file); return [full, Math.round(file.size / 1024)]; }
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: full });
    link.click();
    return `${full}, ${Math.round(file.size / 1024)} KB. Reload the page to get it back to normal.`;
  };
  window.stillNames = Object.keys(pictures);
})();
