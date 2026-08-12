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
  pages/
    WelcomePage.jsx   the form: file input + universe size, validation
    GamePage.jsx      the canvas
    *.css             one stylesheet per page, every rule scoped by #id
public/               favicon.svg, icons.svg
src/assets/           hero.png, react.svg, vite.svg — all currently unused
```

## Architecture

**Routing.** There is none. [App.jsx](src/App.jsx) holds a `config` state:
`null` renders `WelcomePage`, anything else renders `GamePage`. `WelcomePage`
calls `onStart(config)`; `GamePage` gets an `onExit` prop it does not use yet.

**The config object** is created in one place — `handleSubmit` in
[WelcomePage.jsx](src/pages/WelcomePage.jsx) — and flows everywhere else
unchanged:

```js
{ file, pattern, width, height, cellSize, lineThickness }
```

`width`/`height` are in cells, `cellSize`/`lineThickness` in pixels, `pattern`
is the `parseLif` result. Every function in `game/` takes this whole object and
destructures what it needs, so adding a field never changes a signature.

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

## Validation

`canStart` in `WelcomePage` gates the submit button: a parsed file, plus
`width`/`height` 1–1000, `cellSize` 1–100, `lineThickness` 0–10, plus `fits` —
the universe must be at least `minWidth × minHeight`.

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

- `config.file` is kept after parsing but only its name matters at that point.
- The universe cannot be edited by hand — no clicking cells alive or dead.
- `src/assets/*` are leftovers from the Vite template, as is `README.md`.
- `#welcome .error { max-width: 420px }` was added unprompted to stop long
  parser messages stretching the flex column; flagged, never confirmed.