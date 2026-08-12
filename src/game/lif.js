// Parser for the Life 1.05 (".lif") pattern format.
//
// A file is a "#Life 1.05" header, optional "#D" description lines, an optional
// rule ("#N" or "#R survival/birth"), then one or more cell blocks. A block is a
// "#P x y" line giving the upper-left corner — with 0 0 at the centre of the
// universe — followed by rows of "." (dead) and "*" (alive).

const HEADER = /^#Life\s+(\d+\.\d+)\s*$/i
const BLOCK = /^#P\s+(-?\d+)\s+(-?\d+)\s*$/i

// "#N" is defined as exactly "#R 23/3". It is also what the universe falls back
// to when a file names no rule at all.
export const CONWAY = { survival: [2, 3], birth: [3] }

const fail = (index, message) => {
  throw new Error(`Line ${index + 1}: ${message}`)
}

// A neighbour count list: bare digits, no separators, "9" impossible with eight
// neighbours. Duplicates are harmless, so they are folded away rather than
// rejected.
const parseCounts = (digits, index, label) => {
  if (!/^[0-8]*$/.test(digits)) {
    fail(index, `invalid ${label} neighbour counts "${digits}".`)
  }

  return [...new Set(digits)].map(Number).sort((a, b) => a - b)
}

const parseRule = (text, index) => {
  const parts = text.trim().split('/')

  if (parts.length !== 2) {
    fail(index, `rule "${text.trim()}" is not in "survival/birth" form.`)
  }

  return {
    survival: parseCounts(parts[0], index, 'survival'),
    birth: parseCounts(parts[1], index, 'birth'),
  }
}

// Returns { version, descriptions, rule, cells, bounds, minWidth, minHeight }.
//   cells      — the live cells, deduplicated, in universe coordinates (0 0 centre)
//   bounds     — the box they occupy, or null when the pattern is empty
//   minWidth,
//   minHeight  — the smallest universe that still holds every live cell
export function parseLif(text) {
  // Line endings are MSDOS-style in the collection, but Xlife-era files and
  // editors produce all three flavours.
  const lines = text.split(/\r\n|\n|\r/)

  let version = null
  let rule = null
  const descriptions = []

  // Where the next pattern row of the current block lands; null outside a block.
  let cursor = null

  const seen = new Set()
  const cells = []
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const [index, line] of lines.entries()) {
    // "Any line of zero length is completely ignored" — it must not advance the
    // row cursor, so a blank row is written as a single dot instead.
    if (line.length === 0) continue

    if (line.startsWith('#')) {
      const header = HEADER.exec(line)
      if (header) {
        if (version !== null) fail(index, 'duplicate "#Life" header.')
        if (cells.length > 0 || descriptions.length > 0) {
          fail(index, '"#Life" must be the first line.')
        }
        version = header[1]
        continue
      }

      if (version === null) fail(index, 'missing "#Life" header.')

      const tag = line.slice(1, 2).toUpperCase()

      // "#C" is Xlife's comment marker; same meaning as "#D".
      if (tag === 'D' || tag === 'C') {
        descriptions.push(line.slice(2).trim())
        continue
      }

      if (tag === 'N') {
        rule = CONWAY
        continue
      }

      if (tag === 'R') {
        rule = parseRule(line.slice(2), index)
        continue
      }

      if (tag === 'P') {
        const block = BLOCK.exec(line)
        if (!block) fail(index, `malformed "#P" line "${line.trim()}".`)
        cursor = { x: Number(block[1]), y: Number(block[2]) }
        continue
      }

      fail(index, `unknown directive "${line.trim()}".`)
    }

    if (version === null) fail(index, 'missing "#Life" header.')
    if (cursor === null) fail(index, 'pattern row outside of a "#P" block.')

    for (let column = 0; column < line.length; column++) {
      const symbol = line[column]

      if (symbol === '.') continue
      if (symbol !== '*') {
        fail(index, `unexpected character "${symbol}" in a pattern row.`)
      }

      const x = cursor.x + column
      const y = cursor.y
      const key = `${x},${y}`

      // Blocks are allowed to overlap; a cell listed twice is still one cell.
      if (seen.has(key)) continue
      seen.add(key)
      cells.push({ x, y })

      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }

    cursor = { x: cursor.x, y: cursor.y + 1 }
  }

  if (version === null) throw new Error('Not a Life 1.05 file: no "#Life" header.')

  const empty = cells.length === 0

  return {
    version,
    descriptions,
    // No rule specified means "run with whatever the program is set to".
    rule,
    cells,
    bounds: empty ? null : { minX, minY, maxX, maxY },
    // Both bounds are inclusive, so the span counts the end cells too.
    minWidth: empty ? 0 : maxX - minX + 1,
    minHeight: empty ? 0 : maxY - minY + 1,
  }
}