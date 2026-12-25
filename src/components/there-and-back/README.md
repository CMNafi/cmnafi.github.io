# There and back

`/play/there-and-back/` tells Nafi's two hundreds of 2026 as short 3D films: 114* on June 21 and 113 on
August 23. Each has five scenes: home, the drive, the ground, heading home, and putting everything back.
Either film can be saved as a video.

It is a page of its own in Astro, like `/play/f1-data/`. It is not a React component, because the site
has no React, and adding it would make the page heavier without giving the visitor anything. There is no
analytics, no web font, and nothing is fetched from another site while it runs.

## Run, build, deploy

```sh
npm run dev      # http://localhost:4321/play/there-and-back/
npm run build    # writes the whole site to dist/
```

A push to `work`, `main` or `master` publishes the site through `.github/workflows/deploy.yml`.

## Where to change what

| To change | Open |
| --- | --- |
| Any word on the page or in the videos | `story.ts` |
| The scores, balls, dates and matches | `days` in `story.ts` |
| The seven things in the bag | `THINGS` in `story.ts`, and their shapes in `scene/things.ts` |
| How long something takes | `clock.ts` |
| The light at an hour of the day | `scene/hours.ts` |
| Where the camera stands | the shots at the top of `scene/film.ts` |
| The sound | `score()` in `sound.ts` |
| What is written on the videos, and where | `video/frame.ts` |

## How it works

`clock.ts` turns a day into a timeline: which second belongs to which scene, when each ball is hit, how
high the sun is. `scene/film.ts` draws any moment of that timeline, always in the same way. Because of
that, playing, dragging the slider and making a video all use the same code.

- **The slider** is the height of the sun over Land O' Lakes on that date, worked out in `clock.ts`. The
  colours under it come from the same table as the sky.
- **The sound** is made in the browser when a visitor turns it on. There are no recordings. The seven
  things go into the bag on seven rising notes and come out on the same notes falling. On the ground
  every ball is a note, and the notes climb with the score.
- **The video** is made in the browser too. `video/pack.ts` puts the words over each picture on the
  graphics card, the browser's own encoder packs it, and `video/mp4.ts` writes the file. If a browser has
  no encoder, `video/make.ts` plays the film once and records it.

## What is real

- From the scorebook: scores, balls, dates, matches, and 86 as the best of 2025. The numbers are the same
  as in `src/data/season-film.json`.
- Worked out: sunrise, sunset and the height of the sun.
- Drawn: the garage, the road, the ground, the seven things, where each ball went, and the order of the
  runs. June's fours and sixes are not known, so its score climbs evenly. August's 6 fours and 11 sixes
  are Nafi's own count.

## Still pictures

`stills/` holds one picture per scene for the simple view, for devices without 3D, and behind the title.
After changing a scene, take them again with `stills/take.js`. The card for shared links is
`public/cards/there-and-back.jpg`.
