// Just enough of the ZIP format to list an archive and read its entries back.
// Pure, no DOM. Inflating is the platform's job: DecompressionStream does raw
// deflate, which is exactly what a ZIP entry holds.
//
// An archive ends with a central directory — one record per entry, each naming
// the offset of that entry's local header, which the data follows.

const END_SIGNATURE = 0x06054b50
const CENTRAL_SIGNATURE = 0x02014b50
const LOCAL_SIGNATURE = 0x04034b50

const STORED = 0
const DEFLATED = 8

const END_SIZE = 22

// The end record is the last thing in the file, except that up to 65535 bytes of
// archive comment may follow it — so it is found by scanning backwards for its
// signature rather than by seeking to a fixed offset.
const findEnd = (view) => {
  const earliest = Math.max(0, view.byteLength - END_SIZE - 0xffff)

  for (let offset = view.byteLength - END_SIZE; offset >= earliest; offset--) {
    if (view.getUint32(offset, true) === END_SIGNATURE) return offset
  }

  throw new Error('Not a ZIP archive: no end-of-central-directory record.')
}

const inflate = (bytes) => {
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'))

  return new Response(stream).text()
}

// Returns [{ name, text }], where `text()` decompresses that one entry on
// demand — an archive of a thousand patterns should not be inflated whole just
// to find out what is in it.
export async function readZip(file) {
  const buffer = await file.arrayBuffer()
  const view = new DataView(buffer)
  const end = findEnd(view)

  const count = view.getUint16(end + 10, true)
  let offset = view.getUint32(end + 16, true)

  // ZIP64 signals itself by saturating the fields it has outgrown. Reading them
  // at face value would seek into the middle of the archive.
  if (count === 0xffff || offset === 0xffffffff) {
    throw new Error('ZIP64 archives are not supported.')
  }

  const decoder = new TextDecoder()
  const entries = []

  for (let index = 0; index < count; index++) {
    if (view.getUint32(offset, true) !== CENTRAL_SIGNATURE) {
      throw new Error(`Malformed ZIP: no header for entry ${index + 1}.`)
    }

    const method = view.getUint16(offset + 10, true)
    const compressedSize = view.getUint32(offset + 20, true)
    const nameLength = view.getUint16(offset + 28, true)
    const extraLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    const localOffset = view.getUint32(offset + 42, true)
    const name = decoder.decode(new Uint8Array(buffer, offset + 46, nameLength))

    offset += 46 + nameLength + extraLength + commentLength

    // Folders are entries too, and carry no data.
    if (name.endsWith('/')) continue

    entries.push({
      name,
      text: () => {
        if (view.getUint32(localOffset, true) !== LOCAL_SIGNATURE) {
          throw new Error(`Malformed ZIP: "${name}" has no local header.`)
        }

        // The local header repeats the name and may carry a different extra
        // field from the central one, so its own lengths decide where the data
        // starts.
        const data =
          localOffset +
          30 +
          view.getUint16(localOffset + 26, true) +
          view.getUint16(localOffset + 28, true)

        const bytes = new Uint8Array(buffer, data, compressedSize)

        if (method === STORED) return Promise.resolve(decoder.decode(bytes))
        if (method === DEFLATED) return inflate(bytes)

        throw new Error(`"${name}" uses compression method ${method}.`)
      },
    })
  }

  return entries
}
