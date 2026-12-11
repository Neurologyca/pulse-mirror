import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './i18n'       // initialize i18next before rendering
import './index.css'  // Tailwind + CSS variables + global styles
import { installPulseAuth, refreshPulseUser } from './engine2/auth'

// ─── Console filter: output only in development builds ──────────────────────
const CONSOLE_ON = import.meta.env.DEV || import.meta.env.MODE === 'dev'
if (!CONSOLE_ON) {
  const _noop = () => {}
  console.log   = _noop
  console.info  = _noop
  console.warn  = _noop
  console.debug = _noop
}

installPulseAuth()
void refreshPulseUser()

// Apply stored theme before first render to avoid flash of wrong colors
;(() => {
  try {
    const raw = localStorage.getItem('pulse-theme')
    const theme = raw ? (JSON.parse(raw) as { state?: { theme?: string } }).state?.theme : null
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light')
  } catch {
    document.documentElement.setAttribute('data-theme', 'light')
  }
})()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
