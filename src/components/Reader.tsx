import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { api, Book } from '../api'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

export default function Reader() {
  const { id = '' } = useParams()
  const [book, setBook] = useState<Book | null>(null)
  const [file, setFile] = useState<Blob | null>(null)
  const [error, setError] = useState('')
  const [numPages, setNumPages] = useState(0)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [boxWidth, setBoxWidth] = useState(800)
  const stage = useRef<HTMLDivElement>(null)
  const ready = useRef(false)

  useEffect(() => {
    let alive = true
    ready.current = false
    Promise.all([api.book(id), api.pdfBlob(id)])
      .then(([b, f]) => {
        if (!alive) return
        setBook(b)
        setPage(b.last_page ?? 1)
        setFile(f)
      })
      .catch((e) => alive && setError((e as Error).message))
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
  }, [])

  // Save the last page shortly after the reader stops turning pages.
  useEffect(() => {
    if (!ready.current) return
    const timer = setTimeout(() => api.setProgress(id, { lastPage: page }).catch(() => {}), 500)
    return () => clearTimeout(timer)
  }, [id, page])

  const goTo = (n: number) => setPage(Math.min(Math.max(1, n), numPages || Math.max(1, n)))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'ArrowRight') setPage((p) => Math.min(p + 1, numPages || p + 1))
      if (e.key === 'ArrowLeft') setPage((p) => Math.max(1, p - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [numPages])

  const pageWidth = Math.max(240, Math.min(boxWidth - 24, 1000)) * zoom
  const commitPage = (el: HTMLInputElement) => {
    const n = parseInt(el.value, 10)
    if (!isNaN(n)) goTo(n)
    else el.value = String(page)
  }

  return (
    <div className="reader">
      <div className="reader-bar">
        <Link to="/" className="btn ghost">Library</Link>
        <strong className="reader-title">{book?.title ?? 'Opening…'}</strong>
        <div className="reader-controls">
          <button className="btn ghost" onClick={() => goTo(page - 1)} disabled={page <= 1}>Previous</button>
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
          <button className="btn ghost" onClick={() => goTo(page + 1)} disabled={numPages > 0 && page >= numPages}>Next</button>
          <button className="btn ghost" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} aria-label="Zoom out">−</button>
          <button className="btn ghost" onClick={() => setZoom(1)} aria-label="Fit to width">{Math.round(zoom * 100)}%</button>
          <button className="btn ghost" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} aria-label="Zoom in">+</button>
        </div>
      </div>

      <div className="stage" ref={stage}>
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
            <Page pageNumber={page} width={pageWidth} />
          </Document>
        )}
      </div>
    </div>
  )
}
