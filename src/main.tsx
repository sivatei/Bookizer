import ReactDOM from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles.css'

const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined
const root = ReactDOM.createRoot(document.getElementById('root')!)

root.render(
  key ? (
    <ClerkProvider publishableKey={key} afterSignOutUrl="/">
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ClerkProvider>
  ) : (
    <main className="welcome">
      <h1>One setting missing</h1>
      <p>
        Add your Clerk publishable key as <code>VITE_CLERK_PUBLISHABLE_KEY</code> in a <code>.env</code> file, then
        restart the dev server.
      </p>
    </main>
  ),
)
