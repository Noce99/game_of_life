// The universe: a fixed-size grid of cells plus the rule that advances it.
// Pure, no DOM — board.js is what turns these coordinates into pixels.
//
// Cells are a flat Uint8Array indexed `y * width + x`. A generation reads every
// cell of the grid anyway, so a dense array beats the parser's Set of "x,y"
// keys here: no hashing, and the whole board is one allocation.

import { CONWAY } from './lif.js'

// Eight neighbours means a count is always 0-8, so the rule becomes a nine-slot
// lookup instead of an `includes` per cell.
const lookup = (counts) => {
  const allowed = new Array(9).fill(false)
  for (const count of counts) allowed[count] = true
  return allowed
}

// Where the pattern's bounding box lands once centred in the universe.
//
// The file's own origin is "the centre of the current window", but honouring it
// literally would push an off-centre pattern outside a universe the welcome page
// already accepted as big enough — so the bounding box is centred instead.
const placement = ({ width, height }, { bounds, minWidth, minHeight }) => ({
  offsetX: Math.floor((width - minWidth) / 2) - bounds.minX,
  offsetY: Math.floor((height - minHeight) / 2) - bounds.minY,
})

// Generation zero: an empty grid with the config's pattern stamped into it.
export function createUniverse(config) {
  const { width, height, pattern } = config
  const cells = new Uint8Array(width * height)

  if (!pattern || pattern.bounds === null) return cells

  const { offsetX, offsetY } = placement(config, pattern)

  for (const cell of pattern.cells) {
    const x = cell.x + offsetX
    const y = cell.y + offsetY

    // Only reachable if the universe is smaller than the pattern.
    if (x < 0 || x >= width || y < 0 || y >= height) continue

    cells[y * width + x] = 1
  }

  return cells
}

// Live neighbours of (x, y). The universe has edges rather than wrapping: what
// falls off the side is gone, so a glider leaves instead of reappearing on the
// far edge and colliding with the pattern the user sized the universe for.
const countNeighbours = (cells, width, height, x, y) => {
  const firstRow = Math.max(y - 1, 0)
  const lastRow = Math.min(y + 1, height - 1)
  const firstColumn = Math.max(x - 1, 0)
  const lastColumn = Math.min(x + 1, width - 1)

  let count = 0

  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      if (row === y && column === x) continue
      count += cells[row * width + column]
    }
  }

  return count
}

// Advances the grid once. Returns the next generation and the cells that
// actually flipped, so the caller can repaint those instead of the whole board;
// an empty list means the universe has settled.
export function nextGeneration(cells, config) {
  const { width, height, pattern } = config
  // "No rule line at all is legal" — it means run with whatever the program is
  // set to, and this program is set to Conway's.
  const { survival, birth } = pattern?.rule ?? CONWAY
  const survives = lookup(survival)
  const born = lookup(birth)

  const next = new Uint8Array(cells.length)
  const changes = []

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      const alive = cells[index] === 1
      const neighbours = countNeighbours(cells, width, height, x, y)
      const lives = alive ? survives[neighbours] : born[neighbours]

      if (lives) next[index] = 1
      if (lives !== alive) changes.push({ x, y, alive: lives })
    }
  }

  return { cells: next, changes }
}
