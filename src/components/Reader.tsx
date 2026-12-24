import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Bookmark as BookmarkIcon, ChevronLeft, ChevronRight, Highlighter, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { api, Book, Bookmark, Highlight, HighlightColor } from '../api'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

const HL_COLORS: HighlightColor[] = ['yellow', 'green', 'blue', 'pink']

export default function Reader() {
  const { id = '' } = useParams()
  const [book, setBook] = useState<Book | null>(null)
  const [file, setFile] = useState<Blob | null>(null)
  const [error, setError] = useState('')
  const [numPages, setNumPages] = useState(0)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [boxWidth, setBoxWidth] = useState(800)

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [highlights, setHighlights] = useState<Highlight[]>([])
  const [bmNote, setBmNote] = useState('')
  const [selectedQuote, setSelectedQuote] = useState('')
  const [hlColor, setHlColor] = useState<HighlightColor>('yellow')
  const [hlNote, setHlNote] = useState('')
  const [annError, setAnnError] = useState('')

  const stage = useRef<HTMLDivElement>(null)
  const ready = useRef(false)

  useEffect(() => {
    let alive = true
    ready.current = false

    async function load() {
      const [bookRes, pdfRes, annRes] = await Promise.allSettled([
        api.book(id),
        api.pdfBlob(id),
        api.annotations(id),
      ])

      if (!alive) return

      if (bookRes.status === 'fulfilled') {
        setBook(bookRes.value)
        setPage(bookRes.value.last_page ?? 1)
      }
      if (pdfRes.status === 'fulfilled') {
        setFile(pdfRes.value)
      } else {
        setError((pdfRes.reason as Error)?.message || 'Could not load PDF.')
      }
      if (annRes.status === 'fulfilled') {
        setBookmarks(annRes.value.bookmarks)
        setHighlights(annRes.value.highlights)
      }
    }

    load()
    return () => {
      alive = false
    }
  }, [id])

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const observer = new ResizeObserver(() => setBoxWidth(el.clientWidth))
    observer.observe(el)
    setBoxWidth(el.clientWidth)
    return () => observer.disconnect()
  }, [drawerOpen])

  // Save the last page shortly after the reader stops turning pages.
  useEffect(() => {
    if (!ready.current) return
    const timer = setTimeout(() => api.setProgress(id, { lastPage: page }).catch(() => {}), 500)
    return () => clearTimeout(timer)
  }, [id, page])

  const goTo = (n: number) => setPage(Math.min(Math.max(1, n), numPages || Math.max(1, n)))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowRight') setPage((p) => Math.min(p + 1, numPages || p + 1))
      if (e.key === 'ArrowLeft') setPage((p) => Math.max(1, p - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [numPages])

  const captureSelection = () => {
    const text = window.getSelection()?.toString().replace(/\s+/g, ' ').trim() ?? ''
    if (text.length > 0) setSelectedQuote(text)
  }

  const pageHighlights = useMemo(
    () => highlights.filter((h) => h.page === page),
    [highlights, page],
  )

  const renderHighlightedText = useCallback(
    ({ str }: { str: string }) => {
      if (pageHighlights.length === 0 || !str.trim()) return str
      const norm = str.trim()
      const match = pageHighlights.find(
        (h) => h.quote.includes(norm) || norm.includes(h.quote),
      )
      if (!match) return str
      return `<mark class="hl hl-${match.color}">${str.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</mark>`
    },
    [pageHighlights],
  )

  async function saveBookmark() {
    setAnnError('')
    try {
      const created = await api.addBookmark(id, { page, note: bmNote })
      setBookmarks((prev) => [...prev, created].sort((a, b) => a.page - b.page || a.created_at - b.created_at))
      setBmNote('')
    } catch (e) {
      setAnnError((e as Error).message)
    }
  }

  async function removeBookmark(bookmarkId: string) {
    setAnnError('')
    try {
      await api.deleteBookmark(id, bookmarkId)
      setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId))
    } catch (e) {
      setAnnError((e as Error).message)
    }
  }

  async function saveHighlight() {
    if (!selectedQuote) return
    setAnnError('')
    try {
      const created = await api.addHighlight(id, {
        page,
        quote: selectedQuote,
        color: hlColor,
        note: hlNote,
      })
      setHighlights((prev) => [...prev, created].sort((a, b) => a.page - b.page || a.created_at - b.created_at))
      setSelectedQuote('')
      setHlNote('')
      window.getSelection()?.removeAllRanges()
    } catch (e) {
      setAnnError((e as Error).message)
    }
  }

  async function removeHighlight(highlightId: string) {
    setAnnError('')
    try {
      await api.deleteHighlight(id, highlightId)
      setHighlights((prev) => prev.filter((h) => h.id !== highlightId))
    } catch (e) {
      setAnnError((e as Error).message)
    }
  }

  const pageWidth = Math.max(240, Math.min(boxWidth - 24, 1000)) * zoom
  const commitPage = (el: HTMLInputElement) => {
    const n = parseInt(el.value, 10)
    if (!isNaN(n)) goTo(n)
    else el.value = String(page)
  }
  const totalNotes = bookmarks.length + highlights.length

  return (
    <div className="reader">
      <div className="reader-bar">
        <Link to="/" className="btn ghost">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Library</span>
        </Link>
        <strong className="reader-title">{book?.title ?? 'Opening…'}</strong>
        <div className="reader-controls">
          <button className="btn ghost icon-btn" onClick={() => goTo(page - 1)} disabled={page <= 1} aria-label="Previous page" title="Previous page">
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span className="pager">
            <input
              key={page}
              inputMode="numeric"
              defaultValue={page}
              aria-label="Page number"
              onKeyDown={(e) => e.key === 'Enter' && commitPage(e.currentTarget)}
              onBlur={(e) => commitPage(e.currentTarget)}
            />
            <span>of {numPages || '–'}</span>
          </span>
          <button className="btn ghost icon-btn" onClick={() => goTo(page + 1)} disabled={numPages > 0 && page >= numPages} aria-label="Next page" title="Next page">
            <ChevronRight size={18} aria-hidden="true" />
          </button>
          <button className="btn ghost icon-btn" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} aria-label="Zoom out" title="Zoom out">
            <ZoomOut size={16} aria-hidden="true" />
          </button>
          <button className="btn ghost" onClick={() => setZoom(1)} aria-label="Fit to width">{Math.round(zoom * 100)}%</button>
          <button className="btn ghost icon-btn" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} aria-label="Zoom in" title="Zoom in">
            <ZoomIn size={16} aria-hidden="true" />
          </button>
          <button
            className={`btn ${drawerOpen ? 'primary' : 'ghost'}`}
            onClick={() => setDrawerOpen((o) => !o)}
          >
            <BookmarkIcon size={16} aria-hidden="true" />
            <span>Notes{totalNotes > 0 ? ` (${totalNotes})` : ''}</span>
          </button>
        </div>
      </div>

      {selectedQuote && (
        <div className="hl-bar">
          <span className="hl-quote">“{selectedQuote}”</span>
          <div className="hl-bar-controls">
            {HL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`hl-dot hl-${c} ${hlColor === c ? 'on' : ''}`}
                aria-label={`Highlight ${c}`}
                onClick={() => setHlColor(c)}
              />
            ))}
            <input
              type="text"
              placeholder="Optional note…"
              value={hlNote}
              onChange={(e) => setHlNote(e.target.value)}
            />
            <button type="button" className="btn primary" onClick={saveHighlight}>
              <Highlighter size={15} aria-hidden="true" />
              <span>Highlight</span>
            </button>
            <button type="button" className="btn ghost icon-btn" onClick={() => setSelectedQuote('')} aria-label="Cancel" title="Cancel">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <div className="reader-body">
        <div className="stage" ref={stage} onMouseUp={captureSelection} onKeyUp={captureSelection}>
          {error ? (
            <p className="error" role="alert">{error} <Link to="/">Back to the library</Link></p>
          ) : !file ? (
            <p className="note">Loading book…</p>
          ) : (
            <Document
              file={file}
              loading={<p className="note">Preparing pages…</p>}
              error={<p className="error">This PDF couldn’t be opened.</p>}
              onLoadSuccess={({ numPages: n }) => {
                setNumPages(n)
                setPage((p) => Math.min(p, n))
                ready.current = true
              }}
            >
              <Page
                pageNumber={page}
                width={pageWidth}
                customTextRenderer={pageHighlights.length > 0 ? renderHighlightedText : undefined}
              />
            </Document>
          )}
        </div>

        {drawerOpen && (
          <aside className="reader-drawer" aria-label="Bookmarks, notes, and highlights">
            {annError && <p className="error" role="alert">{annError}</p>}

            <section className="drawer-section">
              <h3>Bookmarks &amp; Notes</h3>
              <div className="drawer-form">
                <textarea
                  rows={2}
                  placeholder={`Note for page ${page} (optional)…`}
                  value={bmNote}
                  onChange={(e) => setBmNote(e.target.value)}
                />
                <button type="button" className="btn primary" onClick={saveBookmark}>
                  Bookmark page {page}
                </button>
              </div>
              {bookmarks.length === 0 ? (
                <p className="note">No bookmarks yet.</p>
              ) : (
                <ul className="ann-list">
                  {bookmarks.map((b) => (
                    <li key={b.id} className="ann-item">
                      <div className="ann-head">
                        <button type="button" className="link" onClick={() => goTo(b.page)}>
                          Page {b.page}
                        </button>
                        <button type="button" className="link danger" onClick={() => removeBookmark(b.id)} aria-label="Remove bookmark" title="Remove">
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      {b.note && <p className="ann-note">{b.note}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="drawer-section">
              <h3>Highlights</h3>
              <p className="note" style={{ fontSize: '.8rem', margin: 0 }}>
                Select any text on the page to highlight it.
              </p>
              {highlights.length === 0 ? (
                <p className="note">No highlights yet.</p>
              ) : (
                <ul className="ann-list">
                  {highlights.map((h) => (
                    <li key={h.id} className={`ann-item hl-card hl-${h.color}`}>
                      <div className="ann-head">
                        <button type="button" className="link" onClick={() => goTo(h.page)}>
                          Page {h.page}
                        </button>
                        <button type="button" className="link danger" onClick={() => removeHighlight(h.id)} aria-label="Remove highlight" title="Remove">
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <blockquote className="ann-quote">“{h.quote}”</blockquote>
                      {h.note && <p className="ann-note">{h.note}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        )}
      </div>
    </div>
  )
}
