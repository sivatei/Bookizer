import { useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { SignedIn, SignedOut, SignInButton, UserButton, useAuth } from '@clerk/clerk-react'
import { api, setTokenGetter } from './api'
import Library from './components/Library'
import Reader from './components/Reader'
import ThemeControls from './components/ThemeControls'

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
            Bookizer
          </Link>
          <div className="bar-right">
            <ThemeControls />
            <SignedIn>
              <UserButton />
            </SignedIn>
          </div>
        </header>
      )}
      {isLoaded && (
        <>
          <SignedOut>
            <main className="welcome">
              <h1>Your PDF library, open on any device.</h1>
              <p>Sign in with Google to browse the shelf, pick up where you stopped reading, and keep track of what you want to read next.</p>
              <SignInButton mode="modal">
                <button className="btn primary">Sign in</button>
              </SignInButton>
            </main>
          </SignedOut>
          <SignedIn>
            <Routes>
              <Route path="/" element={<Library isAdmin={isAdmin} />} />
              <Route path="/read/:id" element={<Reader />} />
            </Routes>
          </SignedIn>
        </>
      )}
    </>
  )
}
