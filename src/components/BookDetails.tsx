import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Pencil, Trash2, X } from 'lucide-react'
import { Book } from '../api'
import Cover from './Cover'

type Props = {
  book: Book
  isAdmin: boolean
  onChangeStatus: (book: Book, status: string) => void
  onChangeRating: (book: Book, rating: number | null) => void
  onEdit: (book: Book) => void
  onDelete: (book: Book) => void
  onClose: () => void
}

export default function BookDetails({ book, isAdmin, onChangeStatus, onChangeRating, onEdit, onDelete, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="dialog rect-dialog"
      aria-labelledby="book-details-title"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
    >
      <div className="rect-layout">
        <div className="rect-cover">
          <Cover book={book} />
        </div>

        <div className="details-body">
          <div className="details-head">
            <div>
              <h2 id="book-details-title">{book.title}</h2>
              {book.author && <p className="details-author">by {book.author}</p>}
            </div>
            <button
              type="button"
              className="btn ghost icon-btn"
              onClick={() => dialog.current?.close()}
              aria-label="Close"
              title="Close"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          {book.category && (
            <div className="details-badges">
              {book.category
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
                .map((c) => (
                  <span key={c} className="details-badge">
                    {c}
                  </span>
                ))}
            </div>
          )}

          {book.description ? (
            <p className="details-desc">{book.description}</p>
          ) : (
            <p className="note">No description provided.</p>
          )}

          {book.status === 'reading' && (book.last_page ?? 1) > 1 && (
            <p className="progress">Stopped on page {book.last_page}</p>
          )}

          <div className="details-meta-row">
            <label className="details-status">
              Reading status
              <select
                value={book.status ?? 'none'}
                onChange={(e) => onChangeStatus(book, e.target.value)}
                aria-label={`Status of ${book.title}`}
              >
                <option value="none">Not on a list</option>
                <option value="want">Want to read</option>
                <option value="reading">Reading</option>
                <option value="finished">Finished</option>
              </select>
            </label>

            <div className="details-rating">
              <span>Rating</span>
              <div className="stars" role="group" aria-label={`Rate ${book.title}`}>
                {[1, 2, 3, 4, 5].map((n) => {
                  const filled = (book.rating ?? 0) >= n
                  return (
                    <button
                      key={n}
                      type="button"
                      className={`star-btn ${filled ? 'on' : ''}`}
                      aria-label={`${n} star${n > 1 ? 's' : ''}`}
                      aria-pressed={book.rating === n}
                      onClick={() => onChangeRating(book, book.rating === n ? null : n)}
                    >
                      ★
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="details-actions">
            <Link to={`/read/${book.id}`} className="btn primary">
              <BookOpen size={16} aria-hidden="true" />
              <span>{book.status === 'reading' && (book.last_page ?? 1) > 1 ? `Continue reading (p. ${book.last_page})` : 'Read book'}</span>
            </Link>
            {isAdmin && (
              <>
                <button type="button" className="btn ghost" onClick={() => onEdit(book)}>
                  <Pencil size={15} aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button type="button" className="btn ghost danger-btn" onClick={() => onDelete(book)}>
                  <Trash2 size={15} aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </dialog>
  )
}
