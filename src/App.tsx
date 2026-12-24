import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { Show, SignInButton, UserButton, useAuth } from '@clerk/react'
import { BookOpen, Bookmark, LogIn, Star } from 'lucide-react'
import { api, setTokenGetter } from './api'
import ContactControls from './components/ContactControls'
import Library from './components/Library'
import ThemeControls from './components/ThemeControls'

const Reader = lazy(() => import('./components/Reader'))

export default function App() {
  const { getToken, isLoaded, isSignedIn } = useAuth()
  setTokenGetter(() => getToken())
  const [isAdmin, setIsAdmin] = useState(false)
  const reading = useLocation().pathname.startsWith('/read/')

  useEffect(() => {
    if (!isSignedIn) {
      setIsAdmin(false)
      return
    }
    api.me().then((me) => setIsAdmin(me.isAdmin)).catch(() => setIsAdmin(false))
  }, [isSignedIn])

  return (
    <>
      {!reading && (
        <header className="bar">
          <Link to="/" className="brand">
            <img src="/logo.png" alt="" className="brand-logo" />
            <span>Bookizer</span>
          </Link>
          <div className="bar-right">
            <Show when="signed-in">
              <ContactControls isAdmin={isAdmin} />
            </Show>
            <ThemeControls />
            <Show when="signed-in">
              <UserButton />
            </Show>
          </div>
        </header>
      )}
      {!isLoaded ? (
        <p className="note" style={{ padding: '2.5rem 1rem', textAlign: 'center' }}>
          Loading…
        </p>
      ) : (
        <>
          <Show when="signed-out">
            <main className="welcome">
              <div className="welcome-hero">
                <span className="welcome-eyebrow">Digital Reading Workspace</span>
                <h1>A focused library for reading, organizing, and annotating.</h1>
                <p>
                  Access curated PDF books across devices, resume at your exact page, and keep bookmarks, highlights,
                  and notes in one place.
                </p>
                <SignInButton mode="modal">
                  <button className="btn primary welcome-cta">
                    <LogIn size={17} aria-hidden="true" />
                    <span>Sign in to Bookizer</span>
                  </button>
                </SignInButton>
              </div>

              <div className="welcome-features">
                <div className="feature-card">
                  <BookOpen size={20} className="feature-icon" aria-hidden="true" />
                  <h2>Seamless Reading</h2>
                  <p>In-browser PDF reader with responsive zoom, keyboard navigation, and automatic page sync.</p>
                </div>
                <div className="feature-card">
                  <Bookmark size={20} className="feature-icon" aria-hidden="true" />
                  <h2>Notes &amp; Highlights</h2>
                  <p>Bookmark key pages, highlight passages in color, and jump directly back to any note.</p>
                </div>
                <div className="feature-card">
                  <Star size={20} className="feature-icon" aria-hidden="true" />
                  <h2>Structured Shelves</h2>
                  <p>Filter by category, rate titles, and organize Reading, Want to Read, and Finished lists.</p>
                </div>
              </div>
            </main>
          </Show>
          <Show when="signed-in">
            <Suspense fallback={<p className="note" style={{ padding: '2.5rem 1rem', textAlign: 'center' }}>Opening reader…</p>}>
              <Routes>
                <Route path="/" element={<Library isAdmin={isAdmin} />} />
                <Route path="/read/:id" element={<Reader />} />
              </Routes>
            </Suspense>
          </Show>
        </>
      )}
    </>
  )
}
