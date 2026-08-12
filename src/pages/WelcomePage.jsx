import { useState } from 'react'
import { parseLif } from '../game/lif.js'
import './WelcomePage.css'

const MAX_SIZE = 1000

const isInRange = (value, min, max) =>
  Number.isInteger(value) && value >= min && value <= max

// Grows a side of the universe to hold the pattern just chosen. Clamped to the
// maximum, so a pattern too big for any universe keeps the red notice instead of
// getting a size the number input would reject anyway. A blank field reads as
// NaN, which becomes the pattern's own minimum.
const grownToFit = (value, minimum) =>
  Math.min(MAX_SIZE, Math.max(Number.isInteger(value) ? value : 0, minimum))

function WelcomePage({ onStart }) {
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [pattern, setPattern] = useState(null)
  const [width, setWidth] = useState(50)
  const [height, setHeight] = useState(50)
  const [cellSize, setCellSize] = useState(20)
  const [lineThickness, setLineThickness] = useState(1)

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
    setWidth((value) => grownToFit(value, parsed.minWidth))
    setHeight((value) => grownToFit(value, parsed.minHeight))
  }

  // A universe smaller than the pattern's bounding box could not hold it.
  const fits =
    pattern !== null && width >= pattern.minWidth && height >= pattern.minHeight

  const notice =
    pattern === null
      ? ''
      : pattern.minWidth === 0
        ? 'The pattern has no live cells.'
        : `The pattern needs a universe of at least ${pattern.minWidth} × ${pattern.minHeight} cells.`

  const canStart =
    file !== null &&
    fits &&
    isInRange(width, 1, MAX_SIZE) &&
    isInRange(height, 1, MAX_SIZE) &&
    isInRange(cellSize, 1, 100) &&
    isInRange(lineThickness, 0, 10)

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!canStart) return
    onStart({ file, pattern, width, height, cellSize, lineThickness })
  }

  return (
    <form id="welcome" onSubmit={handleSubmit}>
      <h1>Welcome to the Noce&apos;s Game of Life</h1>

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

      <fieldset className="universe">
        <legend>Universe size</legend>
        <div className="field">
          <label htmlFor="width">Width</label>
          <input
            id="width"
            type="number"
            min={1}
            max={MAX_SIZE}
            value={width}
            onChange={(event) => setWidth(event.target.valueAsNumber)}
          />
        </div>
        <div className="field">
          <label htmlFor="height">Height</label>
          <input
            id="height"
            type="number"
            min={1}
            max={MAX_SIZE}
            value={height}
            onChange={(event) => setHeight(event.target.valueAsNumber)}
          />
        </div>
        <div className="field">
          <label htmlFor="cell-size">Square size (px)</label>
          <input
            id="cell-size"
            type="number"
            min={1}
            max={100}
            value={cellSize}
            onChange={(event) => setCellSize(event.target.valueAsNumber)}
          />
        </div>
        <div className="field">
          <label htmlFor="line-thickness">Line thickness (px)</label>
          <input
            id="line-thickness"
            type="number"
            min={0}
            max={10}
            value={lineThickness}
            onChange={(event) => setLineThickness(event.target.valueAsNumber)}
          />
        </div>
      </fieldset>

      <button type="submit" className="start" disabled={!canStart}>
        Start the game
      </button>
    </form>
  )
}

export default WelcomePage
