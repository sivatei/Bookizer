import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, Book, Status } from '../api'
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

  const categories = useMemo(() => [...new Set(books.map((b) => b.category).filter(Boolean))].sort(), [books])

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return books
      .filter((b) => !needle || `${b.title} ${b.author} ${b.category} ${b.description}`.toLowerCase().includes(needle))
      .filter((b) => !category || b.category === category)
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
      all.map((b) => (b.id === book.id ? { ...b, status, last_page: status ? b.last_page : null } : b)),
    )
    try {
      await api.setProgress(book.id, { status: value as Status | 'none' })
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
        <input
          type="search"
          className="search"
          placeholder="Search title, author, or category"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search books"
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort by">
          <option value="new">Newest first</option>
          <option value="title">Title</option>
          <option value="author">Author</option>
        </select>
        {isAdmin && (
          <button className="btn primary" onClick={() => setEditing('new')}>
            Add book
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
            <Link to={`/read/${b.id}`} className="cover-link" aria-label={`Read ${b.title}`}>
              <Cover book={b} />
            </Link>
            <h2>{b.title}</h2>
            {b.author && <p className="author">{b.author}</p>}
            {b.category && <p className="category">{b.category}</p>}
            {b.description && <p className="desc">{b.description}</p>}
            {b.status === 'reading' && (b.last_page ?? 1) > 1 && <p className="progress">Stopped on page {b.last_page}</p>}
            <select value={b.status ?? 'none'} onChange={(e) => changeStatus(b, e.target.value)} aria-label={`Status of ${b.title}`}>
              <option value="none">Not on a list</option>
              <option value="want">Want to read</option>
              <option value="reading">Reading</option>
              <option value="finished">Finished</option>
            </select>
            {isAdmin && (
              <div className="admin-actions">
                <button className="link" onClick={() => setEditing(b)}>Edit</button>
                <button className="link danger" onClick={() => remove(b)}>Delete</button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {editing && (
        <BookForm
          book={editing === 'new' ? undefined : editing}
          categories={categories}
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
