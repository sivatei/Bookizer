import { useEffect, useRef, useState } from 'react'
import { Moon, Palette, RotateCcw, Sun, X } from 'lucide-react'

const KEY = 'bookizer-theme'

type ThemeMode = 'light' | 'dark'

interface ThemeSettings {
  mode: ThemeMode
  palette: string
  font: string
}

const FONTS = [
  { label: 'Sans-serif', value: 'var(--sans)' },
  { label: 'Serif', value: 'var(--serif)' },
  { label: 'Monospace', value: 'var(--mono)' },
]

type Palette = {
  name: string
  lightBg: string
  lightInk: string
  darkBg: string
  darkSurface: string
  accent: string
  swatches: [string, string, string, string, string]
}

const PALETTES: Palette[] = [
  {
    name: 'Blush & Sky',
    lightBg: '#fcf7f7',
    lightInk: '#1f2328',
    darkBg: '#14161c',
    darkSurface: '#1c2028',
    accent: '#8d9cc2',
    swatches: ['#f6dbd7', '#ecc0c9', '#b5c3dd', '#f1b3b5', '#a2aec9'],
  },
  {
    name: 'Mint & Sage',
    lightBg: '#f6faf7',
    lightInk: '#1c2420',
    darkBg: '#121814',
    darkSurface: '#1a221d',
    accent: '#7c917b',
    swatches: ['#d9ede2', '#cddce5', '#c8d3bc', '#a4b7c3', '#93a492'],
  },
  {
    name: 'Lilac & Slate',
    lightBg: '#f8f7f9',
    lightInk: '#222129',
    darkBg: '#15151b',
    darkSurface: '#1e1e26',
    accent: '#8b96b0',
    swatches: ['#dad0d7', '#d5cac6', '#c9d1dd', '#babbd2', '#9ea8bf'],
  },
  {
    name: 'Dusty Plum',
    lightBg: '#faf8f7',
    lightInk: '#231f24',
    darkBg: '#16141a',
    darkSurface: '#201d26',
    accent: '#7d81a6',
    swatches: ['#ebdfd8', '#e1c3c8', '#c3b1c3', '#9b9bc4', '#8589ab'],
  },
  {
    name: 'Meadow',
    lightBg: '#fafaf4',
    lightInk: '#1e241f',
    darkBg: '#141814',
    darkSurface: '#1c221d',
    accent: '#7c9281',
    swatches: ['#edebcf', '#b9d8c2', '#d1d9bd', '#b3cab8', '#91a696'],
  },
  {
    name: 'Peach & Mist',
    lightBg: '#fbf7f7',
    lightInk: '#242020',
    darkBg: '#16161b',
    darkSurface: '#1f2027',
    accent: '#8b96ad',
    swatches: ['#edd8d5', '#bfc6d1', '#d6a694', '#b6b9d0', '#9fa9bd'],
  },
  {
    name: 'Rose & Blue',
    lightBg: '#fbf6f6',
    lightInk: '#1f232b',
    darkBg: '#13171d',
    darkSurface: '#1b212a',
    accent: '#6f96bd',
    swatches: ['#f0cbcb', '#c0c6db', '#df9c99', '#9aaec5', '#81a6c9'],
  },
  {
    name: 'Soft Clay',
    lightBg: '#faf7f6',
    lightInk: '#222320',
    darkBg: '#141815',
    darkSurface: '#1d221e',
    accent: '#7c9180',
    swatches: ['#ebd9d4', '#ced7cd', '#dfbbae', '#a5b5a8', '#8ea192'],
  },
  {
    name: 'Warm Oat',
    lightBg: '#f9f8f5',
    lightInk: '#23231e',
    darkBg: '#171714',
    darkSurface: '#21211d',
    accent: '#8a8f7e',
    swatches: ['#e2ded2', '#efe7ca', '#d7d4c1', '#bfb9a4', '#a2a697'],
  },
]

const DEFAULTS: ThemeSettings = {
  mode: 'light',
  palette: PALETTES[0].name,
  font: 'var(--sans)',
}

function resolveVars(mode: ThemeMode, paletteName: string) {
  const p = PALETTES.find((x) => x.name === paletteName) ?? PALETTES[0]
  if (mode === 'dark') {
    return {
      bg: p.darkBg,
      surface: p.darkSurface,
      ink: '#eceff3',
      accent: p.accent,
      onAccent: '#ffffff',
    }
  }
  return {
    bg: p.lightBg,
    surface: '#ffffff',
    ink: p.lightInk,
    accent: p.accent,
    onAccent: '#ffffff',
  }
}

function loadSaved(): ThemeSettings {
  const systemDark = document.documentElement.dataset.theme === 'dark'
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<ThemeSettings>
    return {
      mode: raw.mode === 'dark' || raw.mode === 'light' ? raw.mode : systemDark ? 'dark' : 'light',
      palette: PALETTES.some((p) => p.name === raw.palette) ? (raw.palette as string) : PALETTES[0].name,
      font: raw.font ?? DEFAULTS.font,
    }
  } catch {
    return { ...DEFAULTS, mode: systemDark ? 'dark' : 'light' }
  }
}

export default function ThemeControls() {
  const [theme, setTheme] = useState<ThemeSettings>(loadSaved)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = document.documentElement
    const vars = resolveVars(theme.mode, theme.palette)
    d.dataset.theme = theme.mode
    d.style.setProperty('--accent', vars.accent)
    d.style.setProperty('--on-accent', vars.onAccent)
    d.style.setProperty('--bg', vars.bg)
    d.style.setProperty('--surface', vars.surface)
    d.style.setProperty('--ink', vars.ink)
    d.style.setProperty('--font-body', theme.font)
    d.style.setProperty('--font-heading', theme.font)
    localStorage.setItem(KEY, JSON.stringify({ ...theme, ...vars }))
  }, [theme])

  const patch = (next: Partial<ThemeSettings>) => setTheme((prev) => ({ ...prev, ...next }))

  return (
    <div className="theme">
      <button
        className="btn ghost icon-btn"
        type="button"
        onClick={() => patch({ mode: theme.mode === 'dark' ? 'light' : 'dark' })}
        title={theme.mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-label={theme.mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {theme.mode === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
      </button>
      <button
        className="btn ghost icon-btn"
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        title="Theme"
        aria-label="Theme"
      >
        <Palette size={18} aria-hidden="true" />
      </button>

      <dialog
        ref={dialogRef}
        className="dialog theme-dialog"
        aria-labelledby="theme-dialog-title"
        onClick={(e) => e.target === dialogRef.current && dialogRef.current.close()}
      >
        <div className="theme-head">
          <h2 id="theme-dialog-title">Theme</h2>
          <button
            className="btn ghost icon-btn"
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close"
            title="Close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="theme-sections">
          <section className="theme-section">
            <h3>Color Theme</h3>
            <div className="preset-grid">
              {PALETTES.map((p) => {
                const active = theme.palette === p.name
                return (
                  <button
                    key={p.name}
                    type="button"
                    className={`preset-card ${active ? 'on' : ''}`}
                    onClick={() => patch({ palette: p.name })}
                  >
                    <span className="preset-bars" aria-hidden="true">
                      {p.swatches.map((hex) => (
                        <span key={hex} style={{ background: hex }} />
                      ))}
                    </span>
                    <span className="preset-name">{p.name}</span>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="theme-section">
            <h3>Font</h3>
            <div className="theme-pills" role="group" aria-label="Font style">
              {FONTS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  className={`pill ${theme.font === f.value ? 'on' : ''}`}
                  style={{ fontFamily: f.value }}
                  onClick={() => patch({ font: f.value })}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </section>

          <div className="actions" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '.25rem' }}>
            <button type="button" className="btn ghost" onClick={() => setTheme(DEFAULTS)}>
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button type="button" className="btn primary" onClick={() => dialogRef.current?.close()}>
              Done
            </button>
          </div>
        </div>
      </dialog>
    </div>
  )
}
