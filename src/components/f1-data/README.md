# Two pages, one circuit

| Page | What it follows | What joins it up |
| --- | --- | --- |
| `/play/f1-data/` **Where Does F1 Data Go?** | One locked tyre, through five rooms: car, radio link, pit wall, race control, TV | One yellow packet |
| `/explore/` **The circuit** | Me, through nine corners and eight stops: story, ideas, play, notes, garage, cricket, films, connect | One red ribbon |

They share the circuit, the car, the camera and the look, and they are told the same way: at every stop there are the words the room would use, and then one plain line. Turn five is on both of them, and they link to each other there.

Both are standalone pages: no analytics, no web fonts, no keys, and nothing fetched from another site while they run.

## Run, build, deploy

```
npm install
npm run dev        open http://localhost:4321/play/f1-data/ or /explore/
npm run build      makes the whole site in dist/
npm run preview    shows that build
npm run check      type check
```

Pushing to `master` starts `.github/workflows/deploy.yml`, which builds and publishes the site. There is nothing extra to set up for these pages. The only package they add is `three`, which draws the 3D.

## Where to edit

| To change | Open |
| --- | --- |
| Every word on the F1 page, and the captions of the lap | `src/components/f1-data/copy.ts` |
| Every word on Explore: stops, choices, corners, race | `src/data/circuit.ts` |
| Sources, my own sums, and what I could not find | `src/components/f1-data/sources.ts` |
| Sensor counts, bandwidth, delays, weekend totals | `copy.ts`, in `counts` and `link` |
| The three columns under the sources, and the closing links | `ui/Ending.astro` |
| Circuit shape and corner names | `sim/track.ts` |
| Top speed, grip, battery, and where the tyre locks | the numbers at the top of `sim/lap.ts` |
| The tyre slider | `sim/strategy.ts` |
| The other cars, gaps and flags | `sim/race.ts` |
| Paint and lettering on the car | `scene/livery.ts` |
| Shape of the car | `scene/car.ts` |
| Colours, type and spacing | `base.css` for both, and for `/play/there-and-back/`, then `f1-data.css` and `src/styles/circuit.css` |
| One of Explore's set pieces | the file with its name in `src/components/explore/scene/` |
| Where the ribbon runs | `src/components/explore/thread.ts` and `scene/ribbon.ts` |

Rules for words: first person, plain verbs, no exclamation points, no em dashes. Facts about me come from `STORY.md`, a story chapter or a published note.

**Citing a number.** Write the key of a source in double braces, like `up to 350 kW{{fiaTech}}`. The page turns it into a small number that links to the list. A key that does not exist stops the build. If two sources disagree, keep both.

**What Explore picks up by itself.** The idea map, the note titles and the film list are read from the site when it is built (`src/lib/circuitFacts.ts`), so new notes appear on their own.

## What is real and what is not

- Everything that moves is simulated in the visitor's browser: the lap, the traces, the tyres, the gaps, the other cars.
- The facts in the text are sourced at the bottom of the F1 page.
- The car is made up. Its size follows the published 2026 rules, and it carries no team, sponsor or driver marks.
- On Explore, the final over is drawn from my match report. The path of each ball is an illustration.
- The lap to beat on Explore is the simulated lap from the F1 page.

## Small screens, and when 3D is not there

- The pages show words, links and a picture first, and load the 3D scene after that.
- No WebGL, data saver, `?view=2d` or the **Simple view** button: a flat version with the same controls, and `three` is not downloaded at all.
- Reduced motion: nothing moves until somebody asks it to.
- No JavaScript: a picture or the map, and all of the text in order.
- A device that struggles: the scene lowers its own resolution first, and then suggests the simple view.
- A phone or tablet: the picture stays on top and the words scroll below it.
- A short laptop window: words and panels shrink together so nothing is cut off. The steps are called `--small`, in `base.css`.

## Taking the pictures again

The simple view, the opening of the F1 page and the cards that show when a link is shared are pictures of the 3D scene. If the car, the light or those cameras change, take them again with `stills/take.js`. The steps are at the top of that file.
