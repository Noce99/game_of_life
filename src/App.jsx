import { useState } from 'react'
import WelcomePage from './pages/WelcomePage.jsx'
import GamePage from './pages/GamePage.jsx'

function App() {
  const [config, setConfig] = useState(null)

  if (config) {
    return <GamePage config={config} onExit={() => setConfig(null)} />
  }

  return <WelcomePage onStart={setConfig} />
}

export default App