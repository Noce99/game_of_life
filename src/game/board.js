const BACKGROUND = '#fff'
const LINE = '#888'
const ALIVE = '#000'
const DEAD = '#fff'

// A cell is preceded by one line, and the grid is closed by a final line:
//   count * (cellSize + lineThickness) + lineThickness
export const boardWidth = ({ width, cellSize, lineThickness }) =>
  width * (cellSize + lineThickness) + lineThickness

export const boardHeight = ({ height, cellSize, lineThickness }) =>
  height * (cellSize + lineThickness) + lineThickness

// Top-left pixel of the cell at column/row `index`.
const cellOrigin = (index, { cellSize, lineThickness }) =>
  lineThickness + index * (cellSize + lineThickness)

// Paints the empty board: white background, then the grid lines in gray.
// Meant to run once, when the canvas is set up.
export function drawGrid(ctx, config) {
  const { width, height, cellSize, lineThickness } = config
  const totalWidth = boardWidth(config)
  const totalHeight = boardHeight(config)

  ctx.fillStyle = BACKGROUND
  ctx.fillRect(0, 0, totalWidth, totalHeight)

  if (lineThickness === 0) return

  // Filled rectangles instead of strokes: strokes are centred on the path and
  // blur across two pixels, fills land exactly where we ask them to.
  ctx.fillStyle = LINE

  for (let column = 0; column <= width; column++) {
    const x = column * (cellSize + lineThickness)
    ctx.fillRect(x, 0, lineThickness, totalHeight)
  }

  for (let row = 0; row <= height; row++) {
    const y = row * (cellSize + lineThickness)
    ctx.fillRect(0, y, totalWidth, lineThickness)
  }
}

// Repaints a single cell, leaving the surrounding lines untouched.
export function drawCell(ctx, config, x, y, alive) {
  const { cellSize } = config

  ctx.fillStyle = alive ? ALIVE : DEAD
  ctx.fillRect(cellOrigin(x, config), cellOrigin(y, config), cellSize, cellSize)
}

// Paints every live cell of a universe, for generation zero and after a reset.
// Single generations are repainted cell by cell through `drawCell` instead —
// only a handful of squares change, and the lines must survive untouched.
export function drawUniverse(ctx, config, cells) {
  const { width, height, cellSize } = config

  ctx.fillStyle = ALIVE

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (cells[y * width + x] === 0) continue

      ctx.fillRect(cellOrigin(x, config), cellOrigin(y, config), cellSize, cellSize)
    }
  }
}
