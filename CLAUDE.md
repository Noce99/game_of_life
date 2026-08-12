# Game of Life — project context

Conway's Game of Life in the browser. The user picks a `.lif` pattern file and a
universe size on a welcome screen, then the pattern is drawn on a canvas.

## Stack

Vite 8 + React 19, **plain JSX, no TypeScript**. oxlint for linting. ESM
(`"type": "module"`). No test runner, no router, no state library, no CSS
framework — everything is hand-written. **Not a git repository.**

```
npm run dev      # vite dev server
npm run build    # vite build
npm run lint     # oxlint
```

## Layout

```
src/
  main.jsx            React root
  App.jsx             page switch
  index.css           CSS variables (light + dark), h1, #root
  game/
    lif.js            parseLif() — Life 1.05 parser, pure, no DOM
    universe.js       the cell grid and the generation step, pure, no DOM
    board.js          canvas drawing, pure functions taking (ctx, config, …)
    zip.js            readZip() — minimal ZIP reader, pure, no DOM
  pages/
    WelcomePage.jsx   two panes: single pattern (left), benchmark (right)
    GamePage.jsx      the canvas
    BenchmarkPage.jsx the same canvas, driven by an archive
    ReportPage.jsx    benchmark timings + the .txt export
    *.css             one stylesheet per page, every rule scoped by #id
public/               favicon.svg — linked from index.html
```

## Architecture

**Routing.** There is none. [App.jsx](src/App.jsx) holds three states — `config`,
`benchmark`, `report` — and renders the first one that is set, checked in that
reverse order (`report`, then `benchmark`, then `config`), falling back to
`WelcomePage`. The report is reached with `benchmark` still set, which is why it
is tested first. Every page's `onExit` is the same `restart`, which clears all
three.

**The config object** is created in one place per pane — `handleSubmit` and
`handleBenchmark` in [WelcomePage.jsx](src/pages/WelcomePage.jsx) — and flows
everywhere else unchanged:

```js
{ file, pattern, width, height, cellSize, lineThickness }   // a game
{ archive, maxGenerations, width, height, cellSize, … }     // a benchmark
```

`width`/`height` are in cells, `cellSize`/`lineThickness` in pixels, `pattern`
is the `parseLif` result. Every function in `game/` takes this whole object and
destructures what it needs, so adding a field never changes a signature — the
benchmark run relies on that, handing `{ ...config, file, pattern }` to the very
same `createUniverse`/`drawGrid` the game page uses.

**Grid math** lives only in [board.js](src/game/board.js). One line precedes
each cell and one closes the grid:

```
totalPixels = count * (cellSize + lineThickness) + lineThickness
cellOrigin  = lineThickness + index * (cellSize + lineThickness)
```

Lines are drawn with `fillRect`, never `stroke()` — strokes centre on the path
and blur across two pixels.

**The universe** lives in [universe.js](src/game/universe.js): a flat
`Uint8Array` indexed `y * width + x`, one byte per cell. `createUniverse(config)`
stamps the pattern into an empty grid; `nextGeneration(cells, config)` returns
`{ cells, changes }`, where `changes` lists only the cells that flipped. Edges do
not wrap — anything outside the grid counts as dead. The rule comes from
`config.pattern.rule`, falling back to `CONWAY` (exported by `lif.js`) when the
file names none.

**Drawing** is imperative in [GamePage.jsx](src/pages/GamePage.jsx): `drawGrid`
paints the empty board, `drawUniverse` paints generation zero, and from then on
each generation repaints only its `changes` through `drawCell`, which leaves the
surrounding lines untouched. The grid itself sits in a ref, not in state — React
renders the control bar, never the canvas.

**The loop** is a `setInterval` in a `useEffect` keyed on `running`/`speed`
(1–60 generations per second). An empty `changes` list means the universe has
settled, so the loop stops itself; period-2 oscillators are not still and keep
running. `Step` is disabled while the timer runs so the two cannot advance the
same grid at once.

## The .lif parser

[lif.js](src/game/lif.js) implements Life 1.05. Returns
`{ version, descriptions, rule, cells, bounds, minWidth, minHeight }`, throws
`Error` with a 1-based line number on bad input. Format rules that shaped the
code:

- `#Life 1.05` header required and must come first.
- `#D` description lines; `#C` accepted too (Xlife's spelling).
- `#N` means exactly `#R 23/3`. `#R survival/birth` takes unseparated digit
  strings; `9` is invalid in both lists. No rule line at all is legal.
- `#P x y` opens a block at an upper-left corner where `0 0` is the centre of
  the universe. Rows of `.` and `*` follow; blocks may overlap, so cells are
  deduplicated through a `Set` of `"x,y"` keys.
- **A zero-length line is completely ignored** and must not advance the row
  cursor — that is why a blank row inside a pattern is written as a single `.`.
- Line endings are MSDOS `\r\n` in the historic collection; the split handles
  all three flavours.

`minWidth`/`minHeight` are inclusive spans (`max - min + 1`) — the smallest
universe that still holds every live cell.

**Placement decision:** `createUniverse` centres the pattern's *bounding box* in
the universe rather than honouring the file's `0 0 = centre` origin literally.
Taking the origin at face value would push an off-centre pattern (say a block
declared at `#P 40 40`) outside a universe the welcome page just accepted as big
enough. The bounds check inside the stamping loop is defensive only.

## The welcome page

Two `<form>` panes side by side under one `h1`, wrapping to a single column
below 380px per pane. Left (`.pane.game`, page background) is the single-pattern
form that builds the `config` and calls `onStart`. Right (`.pane.benchmark`,
`--surface`) asks for a `.zip` of `.lif` files and has its own universe size,
defaulting to `1000 × 1000`, 3px cells, no lines, plus a `Max generations` field
(1–1000000, default 1000) that sits *outside* the `UniverseSize` fieldset — it
bounds the run, not the grid. It calls `onBenchmark`. The archive is checked by
name here and opened by the benchmark page.

Both panes render the same `UniverseSize` component; `prefix` namespaces the
input ids (`game-width`, `benchmark-width`, …) so each label points at its own
field. Each pane keeps its four numbers in one `size` object, which is why
`handleSubmit` can spread it: `onStart({ file, pattern, ...size })`.

## Validation

`canStart` gates the left submit button: a parsed file, plus `sizeIsValid`
(`width`/`height` 1–`MAX_SIZE`, `cellSize` 1–100, `lineThickness` 0–10), plus
`fits` — the universe must be at least `minWidth × minHeight`. `canBenchmark` is
the same `sizeIsValid`, plus a chosen archive and a `maxGenerations` in range.

Picking a file also grows `width`/`height` to the pattern's minimum when they are
smaller (`grownToFit`, clamped to `MAX_SIZE`), so the common case starts without
the user touching the size fields. It only ever grows them — a universe already
larger than the pattern is left alone.

The size notice is one paragraph that changes colour instead of disappearing:
green `.notice` while the pattern fits, red `.error` while it does not, so a
disabled button always has a visible reason. Parse failures render as a separate
red `.error` and clear the file input.

`handleFileChange` is `async` and reads the file with `await file.text()`, so it
captures `event.target` into a local first — the synthetic event is pooled and
`input.value = ''` after the await would otherwise be unsafe.

## The benchmark

[BenchmarkPage.jsx](src/pages/BenchmarkPage.jsx) is the game page with the
controls replaced by a progress bar: same canvas, same drawing calls, no speed,
no buttons. One `useEffect` runs the whole thing —
`readZip` → filter `.lif` → for each entry `parseLif` → `runPattern` → `onDone`.

- **Yielding.** "As fast as possible" still has to repaint, so `runPattern` steps
  in slices of `SLICE_MS` (100ms) and then awaits one `requestAnimationFrame`.
  The reported per-pattern time sums only the slices; the frames in between are
  the page's, not the pattern's — which is why the total is larger than the sum
  of the parts (it is wall clock, and it also covers unzipping and parsing).
- **Stopping.** A pattern ends when `changes` comes back empty (static) or at
  `maxGenerations`; `settled` records which, and the report marks a capped run
  because its time is a floor, not the pattern's own.
- **Skipping.** A file the parser rejects, or one whose `minWidth`/`minHeight`
  exceeds the universe, is pushed to the results with an `error` and no timing —
  `createUniverse` would have clipped it, and a clipped pattern is a different
  pattern.
- **Ending early.** The effect keeps a `run = { cancelled, stopped }` object,
  checked after every `await`. `cancelled` is flipped by the effect cleanup — the
  page is going away, so the results are dropped; without it the StrictMode
  double-mount would put two runs on one canvas. `stopped` is flipped by the
  Cancel button through `runRef`, and the patterns already timed *are* reported.
  The pattern that was mid-run when Cancel was pressed is discarded: its time
  says when the button was pressed, not what the pattern costs. Cancelling before
  the first pattern finishes goes back to the welcome page rather than opening an
  empty report.

The report handed to `onDone` is
`{ archive, width, height, maxGenerations, milliseconds, stopped, patterns }`,
where each pattern is `{ name, generations, settled, milliseconds }` or
`{ name, error }`.
[ReportPage.jsx](src/pages/ReportPage.jsx) shows the total as its `h1`, the
patterns as a table, and exports the same numbers as text through a
`Blob` + `URL.createObjectURL` + a synthetic `<a download>`; `asText` pads the
name column to the longest name because a text file has no other way to align.

[zip.js](src/game/zip.js) is a hand-written reader — no dependency. It scans
backwards for the end-of-central-directory record (an archive comment can follow
it), walks the central directory, and returns `[{ name, text }]` where `text()`
inflates that one entry on demand through `DecompressionStream('deflate-raw')`.
Stored and deflated entries only; ZIP64 is detected by its saturated fields and
rejected with a message rather than misread.

## Conventions

- Comments explain *why*, not what. Existing comments are the house style —
  match their density and tone.
- Derive, don't duplicate: `fits` and `notice` are computed from `pattern` each
  render rather than kept in state.
- CSS is scoped by page id (`#welcome …`, `#game …`); colours come from the
  variables in `index.css`, except canvas colours, which are module constants in
  `board.js`.
- Scrollbar styling is split by engine: `::-webkit-scrollbar` for Chromium,
  `scrollbar-color`/`scrollbar-width` inside `@supports (-moz-appearance: none)`
  for Firefox. **Unverified — the user has never confirmed the Firefox side
  works.**

## Working with this user

- **Do not run `npm run lint` or `vite build` on your own** — repeatedly
  declined. Same for `node -e` verification one-liners.
- **Explain changes in prose instead of proving them with a command.** When a
  turn ends, describe what changed and why; check arithmetic by hand.
- **Justify any change that was not asked for**, styling especially — an
  unrequested CSS tweak once drew a one-word "Why?".

## Known loose ends

- The board and scrollbar rules are duplicated between `GamePage.css` and
  `BenchmarkPage.css` — id-scoped stylesheets cannot share them.
- `config.file` is kept after parsing but only its name matters at that point.
- The universe cannot be edited by hand — no clicking cells alive or dead.
- `#welcome .error { max-width: 420px }` was added unprompted to stop long
  parser messages stretching the flex column; flagged, never confirmed.