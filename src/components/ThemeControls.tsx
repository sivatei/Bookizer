import { useEffect, useState } from 'react'

const KEY = 'bookizer-theme'

function saved(): { mode?: string; accent?: string } {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
}

export default function ThemeControls() {
  const [mode, setMode] = useState<'light' | 'dark'>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  )
  const [accent, setAccent] = useState<string>(() => saved().accent || '#2b6a5f')

  useEffect(() => {
    document.documentElement.dataset.theme = mode
    document.documentElement.style.setProperty('--accent', accent)
    localStorage.setItem(KEY, JSON.stringify({ mode, accent }))
  }, [mode, accent])

  return (
    <div className="theme">
      <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} aria-label="Accent color" />
      <button className="btn ghost" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>
        {mode === 'dark' ? 'Light mode' : 'Dark mode'}
      </button>
    </div>
  )
}
