# timeline ✼

**A timeline for React: one store for the playhead and the view, canvas lanes, zoom, pan and keys. It knows nothing
about what's on it.**

It started as the core of [Debrief](https://github.com/jhmcubed/debrief), where a unit is a 600 ms game tick and the
lanes are a boss fight's attacks, hits and prayers. It's a package of its own so that Open transmission, a song's FL
Studio project played in the browser, can use the same engine for bars, beats and clips.

## The rule that makes it fast

React renders the frame: the lanes, their labels, the panels around them. Moving the playhead or the pointer draws on
one overlay canvas from the store, with no React render and no lane redrawn. A lane redraws only when the view moves
(a zoom or a pan). [`tests/Timeline.test.tsx`](tests/Timeline.test.tsx) holds it to that with a `Profiler` over 300
moves of the playhead and the pointer.

It holds with hundreds of lanes too. A lane draws only while it's on screen or near it (an `IntersectionObserver`,
which sees through any scrolling box), and holds no pixels until it's first seen. A lane that missed a zoom while it
was away draws the view it comes back to. The overlay clears only the columns it drew the last time, not a canvas
the height of every lane.

## The parts

| import | what it is |
|---|---|
| `@jhmcubed/timeline/store` | `createTimeline(length, { unitMs, t, from, to, rate })`: the playhead, play state and rate, the stretch in view, hover and a selection; `zoom`, `pan`, `reveal`, `seek`, `play`, `pause`. `useTimeline(tl, select)` reads a slice through `useSyncExternalStore`, re-rendering only when that slice changes. |
| `@jhmcubed/timeline/Timeline` | `<Timeline tl lanes format title? label? grid?>`: the ruler, a label column, the lanes and the overlay. `grid(raw)` picks the ruler's step for `raw` units between labels (by default 1, 2, 5, 10, 25 …; Open transmission counts beats, then bars doubling). Click or drag to move the playhead, shift-drag to select, the wheel to zoom (shift: pan). The readout under the pointer asks every lane's `describe(t)`. |
| `@jhmcubed/timeline/lanes` | `Lane` (a height, a label, an optional `swatch` colour at the label's edge, `draw(ctx, view)` and `describe(t)`), and the kinds built on it: `spanLane`, `markLane`, `barLane`, `curveLane`, `stateLane`, `rowsLane`. |
| `@jhmcubed/timeline/warp` | `warpLane(lane, warp)`: any lane drawn on another clock. It hands the lane a view whose `x()` is the timeline's place for each of the lane's own units, so every lane kind works stretched without knowing it. |
| `@jhmcubed/timeline/keys` | `useTimelineKeys(tl, extra)`: space plays, arrows step (shift: ten), `+` and `−` zoom, `[` and `]` change speed, Home and End, `0` shows it all. A view's own keys in `extra` come first. |
| `@jhmcubed/timeline/VirtualList` | a list that draws only the rows in view, and keeps a followed row in view unless the person has scrolled away. |

## Using it

It isn't on npm. Install it from GitHub, pinned to a tag; npm builds it on install:

    npm install github:jhmcubed/timeline#v0.2.0

React 19 is a peer dependency. The package ships no CSS: the app styles the class names it draws (`.tl`, `.tl-grid`,
`.tl-corner`, `.tl-ruler`, `.tl-labels`, `.tl-label`, `.tl-tracks`, `.tl-lane`, `.tl-overlay`, `.tl-tip`, `.vl` and
`.vl-row`); Debrief's `src/styles.css` is a working example.

## Working on it

    npm install
    npm run typecheck
    npm test
    npm run build

## Licence

MIT. See [LICENSE](LICENSE).
