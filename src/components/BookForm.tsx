import { FormEvent, useEffect, useRef, useState } from 'react'
import { api, Book } from '../api'
import Cover from './Cover'

const BOOK_CATEGORIES = [
  'AI',
  'Technology',
  'Software Engineering',
  'Data Science',
  'Fiction',
  'Literary Fiction',
  'Science Fiction',
  'Fantasy',
  'Mystery & Thriller',
  'Horror',
  'Romance',
  'Historical Fiction',
  'Adventure',
  'Young Adult',
  "Children's",
  'Non-Fiction',
  'Biography & Memoir',
  'History',
  'Science & Nature',
  'Mathematics',
  'Business & Economics',
  'Self-Help & Personal Development',
  'Psychology',
  'Philosophy',
  'Religion & Spirituality',
  'Politics & Society',
  'Law',
  'Education & Reference',
  'Language & Linguistics',
  'Art & Design',
  'Music',
  'Photography',
  'Travel',
  'Cooking & Food',
  'Health & Fitness',
  'Sports',
  'True Crime',
  'Comics & Graphic Novels',
  'Poetry',
  'Drama & Plays',
  'Essays',
  'Other',
]

type Props = {
  book?: Book
  onClose: () => void
  onSaved: () => void
}

export default function BookForm({ book, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [previewTitle, setPreviewTitle] = useState(book?.title ?? '')
  const [previewCoverUrl, setPreviewCoverUrl] = useState<string | null>(null)
  const [removeCover, setRemoveCover] = useState(false)
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    (book?.category ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  )

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  useEffect(() => {
    return () => {
      if (previewCoverUrl) URL.revokeObjectURL(previewCoverUrl)
    }
  }, [previewCoverUrl])

  const extraCategories = selectedCategories.filter((c) => !BOOK_CATEGORIES.includes(c))
  const categoryOptions = [...extraCategories, ...BOOK_CATEGORIES]

  function toggleCategory(cat: string) {
    setSelectedCategories((prev) => (prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]))
  }

  function handleCoverChange(file: File | undefined) {
    if (previewCoverUrl) URL.revokeObjectURL(previewCoverUrl)
    if (file) {
      setPreviewCoverUrl(URL.createObjectURL(file))
      setRemoveCover(false)
    } else {
      setPreviewCoverUrl(null)
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    for (const name of ['pdf', 'cover']) {
      const file = form.get(name)
      if (file instanceof File && file.size === 0) form.delete(name)
    }
    setBusy(true)
    setError('')
    try {
      if (book) await api.updateBook(book.id, form)
      else await api.createBook(form)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="dialog rect-dialog" onClose={onClose}>
      <form onSubmit={submit} className="rect-layout">
        <div className="rect-cover">
          {previewCoverUrl ? (
            <img className="cover" src={previewCoverUrl} alt="Cover preview" />
          ) : book?.has_cover && !removeCover ? (
            <Cover book={book} />
          ) : (
            <div className="cover cover-placeholder" aria-hidden="true">
              <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span>{previewTitle || 'No cover'}</span>
            </div>
          )}
          <span className="note" style={{ fontSize: '.8rem', textAlign: 'center' }}>
            Cover preview
          </span>
          <label className="cover-upload">
            <span>{book?.has_cover ? 'Replace cover' : 'Cover image'}</span>
            <input
              type="file"
              name="cover"
              accept="image/*"
              onChange={(e) => handleCoverChange(e.target.files?.[0])}
            />
          </label>
          {book?.has_cover ? (
            <label className="check cover-remove">
              <input
                type="checkbox"
                name="removeCover"
                value="1"
                checked={removeCover}
                onChange={(e) => setRemoveCover(e.target.checked)}
              />{' '}
              Remove current cover
            </label>
          ) : null}
        </div>

        <div className="form-fields">
          <h2>{book ? 'Edit book' : 'Add a book'}</h2>

          {!book && (
            <label>
              PDF file
              <input
                type="file"
                name="pdf"
                accept="application/pdf,.pdf"
                required
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  const title = titleInput.current
                  if (file && title && !title.value) {
                    const guessed = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ')
                    title.value = guessed
                    setPreviewTitle(guessed)
                  }
                }}
              />
            </label>
          )}
          <label>
            Title
            <input
              ref={titleInput}
              name="title"
              defaultValue={book?.title}
              onChange={(e) => setPreviewTitle(e.target.value)}
              required
            />
          </label>
          <label>
            Author
            <input name="author" defaultValue={book?.author} />
          </label>
          <div className="cat-picker">
            <span>
              Categories{' '}
              {selectedCategories.length > 0 && (
                <span className="note">({selectedCategories.length} selected)</span>
              )}
            </span>
            <input type="hidden" name="category" value={selectedCategories.join(', ')} />
            <div className="cat-pills" role="group" aria-label="Book categories">
              {categoryOptions.map((c) => {
                const active = selectedCategories.includes(c)
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    className={`pill ${active ? 'on' : ''}`}
                    onClick={() => toggleCategory(c)}
                  >
                    {c}
                  </button>
                )
              })}
            </div>
          </div>
          <label>
            Description
            <textarea name="description" rows={3} defaultValue={book?.description} />
          </label>

          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="btn ghost" onClick={() => dialog.current?.close()} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? (book ? 'Saving…' : 'Uploading…') : book ? 'Save changes' : 'Add book'}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  )
}
