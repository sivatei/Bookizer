export type Status = 'want' | 'reading' | 'finished'
export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink'
export type MessageType = 'request' | 'help' | 'feedback'
export type MessageStatus = 'open' | 'resolved'

export type UserMessage = {
  id: string
  user_id: string
  user_email: string
  user_name: string
  type: MessageType
  subject: string
  body: string
  status: MessageStatus
  created_at: number
}

export type Bookmark = {
  id: string
  book_id: string
  page: number
  note: string
  created_at: number
}

export type Highlight = {
  id: string
  book_id: string
  page: number
  quote: string
  color: HighlightColor
  note: string
  created_at: number
}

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
  rating: number | null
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
  setProgress: async (id: string, body: { status?: Status | 'none'; lastPage?: number; rating?: number | null }) => {
    await call(`/api/books/${id}/progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  },
  coverBlob: async (id: string): Promise<Blob> => (await call(`/api/books/${id}/cover`)).blob(),
  // The reader downloads the whole PDF with a fresh token, then renders it locally.
  pdfBlob: async (id: string): Promise<Blob> => (await call(`/api/books/${id}/pdf`)).blob(),
  annotations: async (id: string): Promise<{ bookmarks: Bookmark[]; highlights: Highlight[] }> =>
    (await call(`/api/books/${id}/annotations`)).json(),
  addBookmark: async (id: string, body: { page: number; note?: string }): Promise<Bookmark> =>
    (await call(`/api/books/${id}/bookmarks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })).json(),
  deleteBookmark: async (id: string, bookmarkId: string) => {
    await call(`/api/books/${id}/bookmarks/${bookmarkId}`, { method: 'DELETE' })
  },
  addHighlight: async (
    id: string,
    body: { page: number; quote: string; color?: HighlightColor; note?: string },
  ): Promise<Highlight> =>
    (await call(`/api/books/${id}/highlights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })).json(),
  deleteHighlight: async (id: string, highlightId: string) => {
    await call(`/api/books/${id}/highlights/${highlightId}`, { method: 'DELETE' })
  },
  sendMessage: async (body: { type: MessageType; subject: string; body: string }): Promise<UserMessage> =>
    (await call('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })).json(),
  messages: async (): Promise<UserMessage[]> => (await call('/api/messages')).json(),
  updateMessageStatus: async (id: string, status: MessageStatus) => {
    await call(`/api/messages/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
  },
  deleteMessage: async (id: string) => {
    await call(`/api/messages/${id}`, { method: 'DELETE' })
  },
}
