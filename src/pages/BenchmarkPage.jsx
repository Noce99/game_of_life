import { useEffect, useRef, useState } from 'react'
import { boardWidth, boardHeight, drawGrid, drawUniverse, drawCell } from '../game/board.js'
import { createUniverse, nextGeneration } from '../game/universe.js'
import { parseLif } from '../game/lif.js'
import { readZip } from '../game/zip.js'
import './BenchmarkPage.css'

// How long a run may hold the thread before it hands a frame back. There is no
// speed to set here — a pattern runs as fast as the machine manages — but a loop
// that never yields paints nothing and moves no progress bar. A tenth of a
// second keeps the page alive while spending almost all the time stepping.
const SLICE_MS = 100

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

// Runs one pattern until it goes static or hits the generation cap.
//
// The reported time is the time actually spent stepping: the frames handed back
// to the browser in between belong to the page, not to the pattern. `run` is how
// the page calls a halt, `onSlice` reports the generation reached so far.
async function runPattern(ctx, config, run, onSlice) {
  let cells = createUniverse(config)
  drawGrid(ctx, config)
  drawUniverse(ctx, config, cells)

  let milliseconds = 0
  let generations = 0
  let settled = false

  while (
    !settled &&
    generations < config.maxGenerations &&
    !run.cancelled &&
    !run.stopped
  ) {
    const started = performance.now()

    do {
      const next = nextGeneration(cells, config)
      cells = next.cells

      for (const change of next.changes) {
        drawCell(ctx, config, change.x, change.y, change.alive)
      }

      generations++
      // Nothing flipped, so nothing ever will again.
      settled = next.changes.length === 0
    } while (
      !settled &&
      generations < config.maxGenerations &&
      performance.now() - started < SLICE_MS
    )

    milliseconds += performance.now() - started
    onSlice(generations)
    await nextFrame()
  }

  return { generations, settled, milliseconds }
}

function BenchmarkPage({ config, onDone, onExit }) {
  const canvasRef = useRef(null)
  const boardRef = useRef(null)
  // The run lives inside the effect; this is what Cancel reaches it through.
  const runRef = useRef(null)

  const [progress, setProgress] = useState({
    done: 0,
    total: 0,
    name: '',
    generation: 0,
  })
  const [error, setError] = useState('')

  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d')
    drawGrid(ctx, config)

    // Patterns are centred in the universe, so a board too big for the window
    // opens on its middle instead of its top-left corner.
    const board = boardRef.current
    board.scrollLeft = (board.scrollWidth - board.clientWidth) / 2
    board.scrollTop = (board.scrollHeight - board.clientHeight) / 2

    // Two ways to end early, and they are not the same. `cancelled` means the
    // page is going away — StrictMode mounts twice in development, and the first
    // run has to give up at its next yield instead of racing the second one for
    // the same canvas — so its results are dropped. `stopped` is the Cancel
    // button: the patterns already timed are still measurements, so they are
    // reported.
    const run = { cancelled: false, stopped: false }
    runRef.current = run

    const benchmark = async () => {
      const started = performance.now()

      let entries
      try {
        entries = await readZip(config.archive)
      } catch (failure) {
        setError(failure.message)
        return
      }

      if (run.cancelled) return

      const patterns = entries.filter((entry) =>
        entry.name.toLowerCase().endsWith('.lif'),
      )

      if (patterns.length === 0) {
        setError('The archive holds no ".LIF" files.')
        return
      }

      const results = []

      for (const [index, entry] of patterns.entries()) {
        if (run.cancelled) return
        if (run.stopped) break

        setProgress({
          done: index,
          total: patterns.length,
          name: entry.name,
          generation: 0,
        })

        // A file the parser rejects, or one that would be stamped in clipped,
        // is reported rather than timed: a mutilated pattern is not the pattern
        // the archive holds, and half a run is not a measurement.
        let pattern
        try {
          pattern = parseLif(await entry.text())
        } catch (failure) {
          results.push({ name: entry.name, error: failure.message })
          continue
        }

        if (pattern.minWidth > config.width || pattern.minHeight > config.height) {
          results.push({
            name: entry.name,
            error: `Needs a universe of at least ${pattern.minWidth} × ${pattern.minHeight} cells.`,
          })
          continue
        }

        const outcome = await runPattern(
          ctx,
          { ...config, file: entry.name, pattern },
          run,
          (generation) =>
            setProgress((current) => ({ ...current, generation })),
        )

        // A pattern cut off mid-run is not a measurement: its time says when the
        // button was pressed, not what the pattern costs.
        if (run.stopped) break

        results.push({ name: entry.name, ...outcome })
      }

      if (run.cancelled) return

      onDone({
        archive: config.archive.name,
        width: config.width,
        height: config.height,
        maxGenerations: config.maxGenerations,
        milliseconds: performance.now() - started,
        stopped: run.stopped,
        patterns: results,
      })
    }

    benchmark()

    return () => {
      run.cancelled = true
    }
  }, [config, onDone])

  const percent =
    progress.total === 0 ? 0 : (progress.done / progress.total) * 100

  const handleCancel = () => {
    runRef.current.stopped = true
    // Nothing has finished yet, so there would be no report to show: go straight
    // back instead of opening an empty one.
    if (progress.done === 0) onExit()
  }

  return (
    <main id="benchmark">
      <div className="controls">
        {error ? (
          <>
            <p className="error">{error}</p>
            <button type="button" onClick={onExit}>
              Back
            </button>
          </>
        ) : (
          <>
            <span className="counter">
              {progress.done} / {progress.total}
            </span>
            <div className="progress">
              <div className="bar" style={{ width: `${percent}%` }} />
            </div>
            <span className="name">
              {progress.total === 0
                ? `Unzipping ${config.archive.name}…`
                : progress.name}
            </span>
            <span className="counter">Generation {progress.generation}</span>
            {/* The run notices at its next yield, a tenth of a second away. */}
            <button type="button" onClick={handleCancel}>
              Cancel
            </button>
          </>
        )}
      </div>

      <div className="board" ref={boardRef}>
        <canvas
          ref={canvasRef}
          width={boardWidth(config)}
          height={boardHeight(config)}
        />
      </div>
    </main>
  )
}

export default BenchmarkPage
