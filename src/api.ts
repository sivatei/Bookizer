export type Status = 'want' | 'reading' | 'finished'

export type Book = {
  id: string
  title: string
  author: string
  description: string
  category: string
  created_at: number
  updated_at: number
  has_cover: number
  status: Status | null
  last_page: number | null
}

let getToken: () => Promise<string | null> = async () => null
export const setTokenGetter = (fn: () => Promise<string | null>) => {
  getToken = fn
}

async function call(path: string, init: RequestInit = {}) {
  const token = await getToken()
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch(path, { ...init, headers })
  if (!res.ok) {
    let message = res.statusText || 'Request failed.'
    try {
      message = (await res.json()).error ?? message
    } catch {
      /* keep the status text */
    }
    throw new Error(message)
  }
  return res
}

export const api = {
  me: async (): Promise<{ userId: string; isAdmin: boolean }> => (await call('/api/me')).json(),
  books: async (): Promise<Book[]> => (await call('/api/books')).json(),
  book: async (id: string): Promise<Book> => (await call(`/api/books/${id}`)).json(),
  createBook: async (form: FormData): Promise<Book> => (await call('/api/books', { method: 'POST', body: form })).json(),
  updateBook: async (id: string, form: FormData): Promise<Book> =>
    (await call(`/api/books/${id}`, { method: 'PATCH', body: form })).json(),
  deleteBook: async (id: string) => {
    await call(`/api/books/${id}`, { method: 'DELETE' })
  },
  setProgress: async (id: string, body: { status?: Status | 'none'; lastPage?: number }) => {
    await call(`/api/books/${id}/progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  },
  coverBlob: async (id: string): Promise<Blob> => (await call(`/api/books/${id}/cover`)).blob(),
  // The reader downloads the whole PDF with a fresh token, then renders it locally.
  // The same function is where offline copies will be checked first.
  pdfBlob: async (id: string): Promise<Blob> => (await call(`/api/books/${id}/pdf`)).blob(),
}
