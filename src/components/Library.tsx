import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { api, Book, Status } from '../api'
import BookDetails from './BookDetails'
import BookForm from './BookForm'
import Cover from './Cover'

type Filter = 'all' | Status
type Sort = 'new' | 'title' | 'author'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'reading', label: 'Reading' },
  { value: 'want', label: 'Want to read' },
  { value: 'finished', label: 'Finished' },
]

export default function Library({ isAdmin }: { isAdmin: boolean }) {
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('new')
  const [editing, setEditing] = useState<null | 'new' | Book>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selectedBook = useMemo(() => books.find((b) => b.id === selectedId) ?? null, [books, selectedId])

  const load = useCallback(async () => {
    try {
      setBooks(await api.books())
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const splitCategories = (raw: string) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

  const categories = useMemo(
    () => [...new Set(books.flatMap((b) => splitCategories(b.category)))].sort(),
    [books],
  )

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return books
      .filter((b) => !needle || `${b.title} ${b.author} ${b.category} ${b.description}`.toLowerCase().includes(needle))
      .filter((b) => !category || splitCategories(b.category).includes(category))
      .filter((b) => filter === 'all' || b.status === filter)
      .sort((a, b) =>
        sort === 'title'
          ? a.title.localeCompare(b.title)
          : sort === 'author'
            ? a.author.localeCompare(b.author)
            : b.created_at - a.created_at,
      )
  }, [books, query, category, filter, sort])

  async function changeStatus(book: Book, value: string) {
    const status = value === 'none' ? null : (value as Status)
    setBooks((all) =>
      all.map((b) =>
        b.id === book.id
          ? { ...b, status, last_page: status ? b.last_page : null, rating: status ? b.rating : null }
          : b,
      ),
    )
    try {
      await api.setProgress(book.id, { status: value as Status | 'none' })
    } catch (e) {
      setError((e as Error).message)
      load()
    }
  }

  async function changeRating(book: Book, rating: number | null) {
    setBooks((all) =>
      all.map((b) => (b.id === book.id ? { ...b, rating, status: b.status ?? 'reading' } : b)),
    )
    try {
      await api.setProgress(book.id, { rating })
    } catch (e) {
      setError((e as Error).message)
      load()
    }
  }

  async function remove(book: Book) {
    if (!confirm(`Delete “${book.title}”? This removes the PDF for everyone.`)) return
    try {
      await api.deleteBook(book.id)
      setBooks((all) => all.filter((b) => b.id !== book.id))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <main className="library">
      <div className="toolbar">
        <div className="search-wrap">
          <Search size={16} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            className="search"
            placeholder="Search title, author, or category"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search books"
          />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort by">
          <option value="new">Sort: Newest</option>
          <option value="title">Sort: Title (A–Z)</option>
          <option value="author">Sort: Author (A–Z)</option>
        </select>
        {isAdmin && (
          <button className="btn primary" onClick={() => setEditing('new')}>
            <Plus size={16} aria-hidden="true" />
            <span>Add book</span>
          </button>
        )}
      </div>

      <div className="tabs" role="tablist" aria-label="Reading status">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            role="tab"
            aria-selected={filter === f.value}
            className={filter === f.value ? 'tab on' : 'tab'}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {loading && <p className="note">Loading your library…</p>}
      {!loading && books.length === 0 && !error && (
        <p className="note">
          {isAdmin ? 'The shelf is empty. Use “Add book” to upload your first PDF.' : 'No books have been added yet.'}
        </p>
      )}
      {!loading && books.length > 0 && shown.length === 0 && <p className="note">No books match these filters.</p>}

      <ul className="grid">
        {shown.map((b) => (
          <li key={b.id} className="book">
            <button
              type="button"
              className="cover-link cover-btn"
              aria-label={`View details for ${b.title}`}
              onClick={() => setSelectedId(b.id)}
            >
              <Cover book={b} />
            </button>
            <h2>
              <button type="button" className="title-btn" onClick={() => setSelectedId(b.id)}>
                {b.title}
              </button>
            </h2>
            {b.rating && (
              <div className="card-stars" aria-label={`Rated ${b.rating} out of 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={b.rating! >= n ? 'on' : ''}>
                    ★
                  </span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      {selectedBook && (
        <BookDetails
          book={selectedBook}
          isAdmin={isAdmin}
          onChangeStatus={changeStatus}
          onChangeRating={changeRating}
          onEdit={(book) => {
            setSelectedId(null)
            setEditing(book)
          }}
          onDelete={(book) => {
            setSelectedId(null)
            remove(book)
          }}
          onClose={() => setSelectedId(null)}
        />
      )}

      {editing && (
        <BookForm
          book={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            load()
          }}
        />
      )}
    </main>
  )
}
