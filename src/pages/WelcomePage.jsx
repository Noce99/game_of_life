import { useState } from 'react'
import { parseLif } from '../game/lif.js'
import './WelcomePage.css'

const MAX_SIZE = 1000
const MAX_GENERATIONS = 1000000

// A single game opens on a board that is comfortable to watch; the benchmark
// opens on the largest universe allowed, with cells small enough that it still
// fits on a screen and no lines to draw a million times.
const GAME_SIZE = { width: 50, height: 50, cellSize: 20, lineThickness: 1 }
const BENCHMARK_SIZE = {
  width: MAX_SIZE,
  height: MAX_SIZE,
  cellSize: 3,
  lineThickness: 0,
}

// A pattern that never settles has to be stopped by something, and the same
// ceiling for every file is what makes their times comparable.
const BENCHMARK_GENERATIONS = 1000

const isInRange = (value, min, max) =>
  Number.isInteger(value) && value >= min && value <= max

const sizeIsValid = ({ width, height, cellSize, lineThickness }) =>
  isInRange(width, 1, MAX_SIZE) &&
  isInRange(height, 1, MAX_SIZE) &&
  isInRange(cellSize, 1, 100) &&
  isInRange(lineThickness, 0, 10)

// Grows a side of the universe to hold the pattern just chosen. Clamped to the
// maximum, so a pattern too big for any universe keeps the red notice instead of
// getting a size the number input would reject anyway. A blank field reads as
// NaN, which becomes the pattern's own minimum.
const grownToFit = (value, minimum) =>
  Math.min(MAX_SIZE, Math.max(Number.isInteger(value) ? value : 0, minimum))

// Both sides ask for the same four numbers, so the fieldset is written once.
// `prefix` keeps the two sets of ids apart — duplicate ids would point every
// label at the first field of the page.
function UniverseSize({ prefix, size, onChange }) {
  const update = (key) => (event) =>
    onChange({ ...size, [key]: event.target.valueAsNumber })

  return (
    <fieldset className="universe">
      <legend>Universe size</legend>
      <div className="field">
        <label htmlFor={`${prefix}-width`}>Width</label>
        <input
          id={`${prefix}-width`}
          type="number"
          min={1}
          max={MAX_SIZE}
          value={size.width}
          onChange={update('width')}
        />
      </div>
      <div className="field">
        <label htmlFor={`${prefix}-height`}>Height</label>
        <input
          id={`${prefix}-height`}
          type="number"
          min={1}
          max={MAX_SIZE}
          value={size.height}
          onChange={update('height')}
        />
      </div>
      <div className="field">
        <label htmlFor={`${prefix}-cell-size`}>Square size (px)</label>
        <input
          id={`${prefix}-cell-size`}
          type="number"
          min={1}
          max={100}
          value={size.cellSize}
          onChange={update('cellSize')}
        />
      </div>
      <div className="field">
        <label htmlFor={`${prefix}-line-thickness`}>Line thickness (px)</label>
        <input
          id={`${prefix}-line-thickness`}
          type="number"
          min={0}
          max={10}
          value={size.lineThickness}
          onChange={update('lineThickness')}
        />
      </div>
    </fieldset>
  )
}

function WelcomePage({ onStart, onBenchmark }) {
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [pattern, setPattern] = useState(null)
  const [size, setSize] = useState(GAME_SIZE)

  const [archive, setArchive] = useState(null)
  const [archiveError, setArchiveError] = useState('')
  const [benchmarkSize, setBenchmarkSize] = useState(BENCHMARK_SIZE)
  const [maxGenerations, setMaxGenerations] = useState(BENCHMARK_GENERATIONS)

  const handleFileChange = async (event) => {
    // The input is read after an await, so keep a reference to it.
    const input = event.target
    const selected = input.files[0] ?? null

    const reject = (message) => {
      setFile(null)
      setPattern(null)
      setError(message)
      input.value = ''
    }

    if (selected === null) {
      setFile(null)
      setPattern(null)
      setError('')
      return
    }

    if (!selected.name.toLowerCase().endsWith('.lif')) {
      reject('Only ".LIF" files are allowed.')
      return
    }

    let parsed
    try {
      parsed = parseLif(await selected.text())
    } catch (failure) {
      reject(failure.message)
      return
    }

    setError('')
    setFile(selected)
    setPattern(parsed)
    // The chosen size is a default, not a request — widen it to whatever the
    // pattern needs instead of handing back a dead start button.
    setSize((current) => ({
      ...current,
      width: grownToFit(current.width, parsed.minWidth),
      height: grownToFit(current.height, parsed.minHeight),
    }))
  }

  // The archive is only checked by name here: unzipping it is the benchmark
  // page's first job, and it reports what it finds inside as it goes.
  const handleArchiveChange = (event) => {
    const input = event.target
    const selected = input.files[0] ?? null

    if (selected !== null && !selected.name.toLowerCase().endsWith('.zip')) {
      setArchive(null)
      setArchiveError('Only ".ZIP" archives are allowed.')
      input.value = ''
      return
    }

    setArchive(selected)
    setArchiveError('')
  }

  // A universe smaller than the pattern's bounding box could not hold it.
  const fits =
    pattern !== null &&
    size.width >= pattern.minWidth &&
    size.height >= pattern.minHeight

  const notice =
    pattern === null
      ? ''
      : pattern.minWidth === 0
        ? 'The pattern has no live cells.'
        : `The pattern needs a universe of at least ${pattern.minWidth} × ${pattern.minHeight} cells.`

  const canStart = file !== null && fits && sizeIsValid(size)

  const canBenchmark =
    archive !== null &&
    sizeIsValid(benchmarkSize) &&
    isInRange(maxGenerations, 1, MAX_GENERATIONS)

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!canStart) return
    onStart({ file, pattern, ...size })
  }

  // Same shape as the game's config, minus the pattern: the benchmark page
  // parses one file at a time and fills that field in itself.
  const handleBenchmark = (event) => {
    event.preventDefault()
    if (!canBenchmark) return
    onBenchmark({ archive, maxGenerations, ...benchmarkSize })
  }

  return (
    <main id="welcome">
      <h1>Welcome to the Noce&apos;s Game of Life</h1>

      <div className="panes">
        <form className="pane game" onSubmit={handleSubmit}>
          <h2>Single pattern</h2>

          <div className="field">
            <label htmlFor="pattern">Pattern file</label>
            <input
              id="pattern"
              type="file"
              accept=".lif,.LIF"
              onChange={handleFileChange}
            />
            {error && <p className="error">{error}</p>}
            {/* Turns red while the chosen size can't hold the pattern, so the
                disabled start button has a visible reason. */}
            {notice && <p className={fits ? 'notice' : 'error'}>{notice}</p>}
          </div>

          <UniverseSize prefix="game" size={size} onChange={setSize} />

          <button type="submit" className="start" disabled={!canStart}>
            Start the game
          </button>
        </form>

        <form className="pane benchmark" onSubmit={handleBenchmark}>
          <h2>Benchmark</h2>

          <div className="field">
            <label htmlFor="archive">Pattern archive</label>
            <input
              id="archive"
              type="file"
              accept=".zip,.ZIP"
              onChange={handleArchiveChange}
            />
            {archiveError && <p className="error">{archiveError}</p>}
            {archive && <p className="notice">{archive.name}</p>}
          </div>

          <UniverseSize
            prefix="benchmark"
            size={benchmarkSize}
            onChange={setBenchmarkSize}
          />

          {/* Not part of the universe: it is where a pattern that refuses to
              settle gets cut off. */}
          <div className="field">
            <label htmlFor="max-generations">Max generations</label>
            <input
              id="max-generations"
              type="number"
              min={1}
              max={MAX_GENERATIONS}
              value={maxGenerations}
              onChange={(event) =>
                setMaxGenerations(event.target.valueAsNumber)
              }
            />
          </div>

          <button type="submit" className="start" disabled={!canBenchmark}>
            Start the benchmark
          </button>
        </form>
      </div>
    </main>
  )
}

export default WelcomePage
