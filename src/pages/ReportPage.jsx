import './ReportPage.css'

// Milliseconds are what `performance.now()` gives; the unit that reads best
// depends on how long the run took.
const formatDuration = (milliseconds) => {
  if (milliseconds < 1000) return `${milliseconds.toFixed(1)} ms`
  if (milliseconds < 60000) return `${(milliseconds / 1000).toFixed(2)} s`

  const minutes = Math.floor(milliseconds / 60000)
  const seconds = (milliseconds - minutes * 60000) / 1000
  return `${minutes} m ${seconds.toFixed(1)} s`
}

// The same numbers as the table, laid out in columns wide enough for the longest
// name — a text file has no other way to line them up.
const asText = (report) => {
  const column = Math.max(...report.patterns.map(({ name }) => name.length), 7)

  const lines = [
    "Noce's Game of Life — benchmark",
    '',
    `Archive:         ${report.archive}`,
    `Universe:        ${report.width} × ${report.height} cells`,
    `Max generations: ${report.maxGenerations}`,
    `Patterns:        ${report.patterns.length}${report.stopped ? ' (cancelled before the end of the archive)' : ''}`,
    `Total time:      ${formatDuration(report.milliseconds)}`,
    '',
    `${'Pattern'.padEnd(column)}  ${'Generations'.padStart(11)}  ${'Time'.padStart(12)}`,
  ]

  for (const pattern of report.patterns) {
    if (pattern.error) {
      lines.push(`${pattern.name.padEnd(column)}  ${pattern.error}`)
      continue
    }

    const generations = String(pattern.generations).padStart(11)
    const time = formatDuration(pattern.milliseconds).padStart(12)
    const capped = pattern.settled ? '' : '  (capped)'
    lines.push(`${pattern.name.padEnd(column)}  ${generations}  ${time}${capped}`)
  }

  return `${lines.join('\n')}\n`
}

function ReportPage({ report, onExit }) {
  const handleExport = () => {
    const blob = new Blob([asText(report)], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    link.download = `${report.archive.replace(/\.zip$/i, '')}-benchmark.txt`
    link.click()

    // The object URL pins the whole blob in memory until it is let go.
    URL.revokeObjectURL(url)
  }

  return (
    <main id="report">
      <h1>{formatDuration(report.milliseconds)}</h1>

      <p className="summary">
        {report.patterns.length} patterns from {report.archive}, in a{' '}
        {report.width} × {report.height} universe, up to {report.maxGenerations}{' '}
        generations each.
        {/* Otherwise the total reads as the cost of the whole archive. */}
        {report.stopped && ' Cancelled before the end of the archive.'}
      </p>

      <table>
        <thead>
          <tr>
            <th>Pattern</th>
            <th>Generations</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          {report.patterns.map((pattern, index) => (
            <tr key={index}>
              <td>{pattern.name}</td>
              {pattern.error ? (
                <td className="error" colSpan={2}>
                  {pattern.error}
                </td>
              ) : (
                <>
                  {/* A run that hit the cap was cut short, so its time is a
                      floor rather than the pattern's own. */}
                  <td className="number">
                    {pattern.generations}
                    {pattern.settled ? '' : ' (capped)'}
                  </td>
                  <td className="number">
                    {formatDuration(pattern.milliseconds)}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="actions">
        <button type="button" onClick={handleExport}>
          Export as .txt
        </button>
        {/* Nothing else leads off this page, and the run is over. */}
        <button type="button" onClick={onExit}>
          New benchmark
        </button>
      </div>
    </main>
  )
}

export default ReportPage
