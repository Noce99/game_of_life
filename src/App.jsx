import { useState } from 'react'
import WelcomePage from './pages/WelcomePage.jsx'
import GamePage from './pages/GamePage.jsx'
import BenchmarkPage from './pages/BenchmarkPage.jsx'
import ReportPage from './pages/ReportPage.jsx'

function App() {
  const [config, setConfig] = useState(null)
  const [benchmark, setBenchmark] = useState(null)
  const [report, setReport] = useState(null)

  // The welcome page is the way back from everywhere, so leaving a page is
  // always "forget what every page was showing".
  const restart = () => {
    setConfig(null)
    setBenchmark(null)
    setReport(null)
  }

  // The report is checked first: it is reached with the benchmark still set, and
  // it is what should be on screen once the run is over.
  if (report) {
    return <ReportPage report={report} onExit={restart} />
  }

  if (benchmark) {
    return <BenchmarkPage config={benchmark} onDone={setReport} onExit={restart} />
  }

  if (config) {
    return <GamePage config={config} onExit={restart} />
  }

  return <WelcomePage onStart={setConfig} onBenchmark={setBenchmark} />
}

export default App
