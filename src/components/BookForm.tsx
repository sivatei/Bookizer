import { FormEvent, useEffect, useRef, useState } from 'react'
import { api, Book } from '../api'

type Props = {
  book?: Book
  categories: string[]
  onClose: () => void
  onSaved: () => void
}

export default function BookForm({ book, categories, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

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
    <dialog ref={dialog} className="dialog" onClose={onClose}>
      <form onSubmit={submit}>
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
                if (file && title && !title.value) title.value = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ')
              }}
            />
          </label>
        )}
        <label>
          Title
          <input ref={titleInput} name="title" defaultValue={book?.title} required />
        </label>
        <label>
          Author
          <input name="author" defaultValue={book?.author} />
        </label>
        <label>
          Category
          <input name="category" list="categories" defaultValue={book?.category} />
          <datalist id="categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label>
          Description
          <textarea name="description" rows={3} defaultValue={book?.description} />
        </label>
        <label>
          {book?.has_cover ? 'Replace cover' : 'Cover image'}
          <input type="file" name="cover" accept="image/*" />
        </label>
        {book?.has_cover ? (
          <label className="check">
            <input type="checkbox" name="removeCover" value="1" /> Remove the current cover
          </label>
        ) : null}

        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={() => dialog.current?.close()} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? (book ? 'Saving…' : 'Uploading…') : book ? 'Save changes' : 'Add book'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
