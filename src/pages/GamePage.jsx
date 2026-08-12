import { useCallback, useEffect, useRef, useState } from 'react'
import { boardWidth, boardHeight, drawGrid, drawUniverse, drawCell } from '../game/board.js'
import { createUniverse, nextGeneration } from '../game/universe.js'
import './GamePage.css'

// Generations per second.
const MIN_SPEED = 1
const MAX_SPEED = 60

function GamePage({ config, onExit }) {
  const canvasRef = useRef(null)
  const contextRef = useRef(null)
  const boardRef = useRef(null)
  // The grid is not rendered by React — it is painted by hand and only the
  // cells that flipped are redrawn — so it lives in a ref, not in state.
  const universeRef = useRef(null)

  const [generation, setGeneration] = useState(0)
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState(10)

  const reset = useCallback(() => {
    universeRef.current = createUniverse(config)
    drawGrid(contextRef.current, config)
    drawUniverse(contextRef.current, config, universeRef.current)
    setGeneration(0)
    setRunning(false)
  }, [config])

  useEffect(() => {
    contextRef.current = canvasRef.current.getContext('2d')
    reset()

    // The pattern sits in the middle of the universe, so a board too big for the
    // window opens on its centre instead of its top-left corner. Both offsets are
    // zero when the board already fits.
    const board = boardRef.current
    board.scrollLeft = (board.scrollWidth - board.clientWidth) / 2
    board.scrollTop = (board.scrollHeight - board.clientHeight) / 2
  }, [reset])

  const step = useCallback(() => {
    const { cells, changes } = nextGeneration(universeRef.current, config)
    universeRef.current = cells

    for (const change of changes) {
      drawCell(contextRef.current, config, change.x, change.y, change.alive)
    }

    setGeneration((value) => value + 1)
    // Nothing flipped, so nothing ever will again: stop rather than burn a
    // timer on a still life. Oscillators are not caught by this — they change.
    if (changes.length === 0) setRunning(false)
  }, [config])

  useEffect(() => {
    if (!running) return

    const timer = setInterval(step, 1000 / speed)
    return () => clearInterval(timer)
  }, [running, speed, step])

  return (
    <main id="game">
      <div className="controls">
        <button type="button" onClick={() => setRunning((value) => !value)}>
          {running ? 'Pause' : 'Play'}
        </button>
        {/* Stepping while the timer runs would fight it for the same grid. */}
        <button type="button" onClick={step} disabled={running}>
          Step
        </button>
        <button type="button" onClick={reset}>
          Reset
        </button>
        <label htmlFor="speed">Speed</label>
        <input
          id="speed"
          type="range"
          min={MIN_SPEED}
          max={MAX_SPEED}
          value={speed}
          onChange={(event) => setSpeed(event.target.valueAsNumber)}
        />
        <span className="speed">{speed}/s</span>
        <span className="counter">Generation {generation}</span>
        <button type="button" onClick={onExit}>
          New pattern
        </button>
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

export default GamePage
