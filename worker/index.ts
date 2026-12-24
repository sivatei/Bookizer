import { Hono } from 'hono'
import type { Context } from 'hono'
import { createClerkClient, verifyToken } from '@clerk/backend'
import { neon } from '@neondatabase/serverless'

type Bindings = {
  DATABASE_URL: string
  CLERK_SECRET_KEY: string
  ADMIN_USER_ID: string
}
type AppEnv = { Bindings: Bindings; Variables: { userId: string } }
type Ctx = Context<AppEnv>

const app = new Hono<AppEnv>()

// Every API route requires a signed-in Clerk user.
app.use('/api/*', async (c, next) => {
  const header = c.req.header('Authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return c.json({ error: 'Sign in to continue.' }, 401)
  try {
    const payload = await verifyToken(token, { secretKey: c.env.CLERK_SECRET_KEY })
    c.set('userId', payload.sub)
  } catch {
    return c.json({ error: 'Your session expired. Sign in again.' }, 401)
  }
  await next()
})

const sql = (c: Ctx) => neon(c.env.DATABASE_URL)
const isAdmin = (c: Ctx) => !!c.env.ADMIN_USER_ID && c.get('userId') === c.env.ADMIN_USER_ID
const adminOnly = (c: Ctx) => c.json({ error: 'Only the library admin can do this.' }, 403)

const BOOK_SELECT = `
  SELECT b.id, b.title, b.author, b.description, b.category,
         b.created_at::float8 AS created_at, b.updated_at::float8 AS updated_at,
         (b.cover_key IS NOT NULL)::int AS has_cover, ub.status, ub.last_page, ub.rating
  FROM books b
  LEFT JOIN user_books ub ON ub.book_id = b.id AND ub.user_id = $1`

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()
const fileOf = (form: FormData, name: string) => {
  const v = form.get(name)
  return v instanceof File && v.size > 0 ? v : null
}

app.get('/api/me', async (c) => {
  const userId = c.get('userId')
  const db = sql(c)
  const now = Date.now()
  let email = ''
  let name = ''
  let imageUrl = ''
  try {
    const clerk = createClerkClient({ secretKey: c.env.CLERK_SECRET_KEY })
    const user = await clerk.users.getUser(userId)
    email = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? ''
    name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim()
    imageUrl = user.imageUrl ?? ''
  } catch {
    /* still record the user id even if profile lookup fails */
  }
  await db.query(
    `INSERT INTO users (id, email, name, image_url, created_at, last_seen)
     VALUES ($1, $2, $3, $4, $5, $5)
     ON CONFLICT (id) DO UPDATE SET
       email = CASE WHEN $2 <> '' THEN $2 ELSE users.email END,
       name = CASE WHEN $3 <> '' THEN $3 ELSE users.name END,
       image_url = CASE WHEN $4 <> '' THEN $4 ELSE users.image_url END,
       last_seen = $5`,
    [userId, email, name, imageUrl, now],
  )
  return c.json({ userId, isAdmin: isAdmin(c) })
})

app.get('/api/books', async (c) => {
  const db = sql(c)
  const results = await db.query(`${BOOK_SELECT} ORDER BY b.created_at DESC`, [c.get('userId')])
  return c.json(results)
})

app.get('/api/books/:id', async (c) => {
  const db = sql(c)
  const rows = await db.query(`${BOOK_SELECT} WHERE b.id = $2`, [c.get('userId'), c.req.param('id')])
  return rows[0] ? c.json(rows[0]) : c.json({ error: 'Book not found.' }, 404)
})

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

async function putFile(db: ReturnType<typeof sql>, key: string, file: File, contentType: string) {
  const b64 = toBase64(await file.arrayBuffer())
  await db.query(
    `INSERT INTO book_files (key, content_type, data)
     VALUES ($1, $2, decode($3, 'base64'))
     ON CONFLICT (key) DO UPDATE SET content_type = $2, data = decode($3, 'base64')`,
    [key, contentType, b64],
  )
}

async function streamFile(c: Ctx, column: 'pdf_key' | 'cover_key', cache: string) {
  const db = sql(c)
  const rows = (await db.query(
    `SELECT f.content_type, encode(f.data, 'base64') AS b64
     FROM books b
     JOIN book_files f ON f.key = b.${column}
     WHERE b.id = $1`,
    [c.req.param('id')],
  )) as { content_type: string; b64: string }[]
  const row = rows[0]
  if (!row) return c.json({ error: 'File not found.' }, 404)
  return new Response(fromBase64(row.b64), {
    headers: {
      'Content-Type': row.content_type,
      'Cache-Control': cache,
    },
  })
}
app.get('/api/books/:id/cover', (c) => streamFile(c, 'cover_key', 'private, max-age=86400'))
app.get('/api/books/:id/pdf', (c) => streamFile(c, 'pdf_key', 'private, max-age=3600'))

app.post('/api/books', async (c) => {
  if (!isAdmin(c)) return adminOnly(c)
  const form = await c.req.formData()
  const title = text(form, 'title')
  const pdf = fileOf(form, 'pdf')
  const cover = fileOf(form, 'cover')
  if (!title || !pdf) return c.json({ error: 'A title and a PDF file are required.' }, 400)
  if (!pdf.name.toLowerCase().endsWith('.pdf')) return c.json({ error: 'The book file must be a .pdf.' }, 400)
  if (cover && !cover.type.startsWith('image/')) return c.json({ error: 'The cover must be an image.' }, 400)

  const id = crypto.randomUUID()
  const now = Date.now()
  const db = sql(c)
  await putFile(db, `pdf/${id}.pdf`, pdf, 'application/pdf')
  let coverKey: string | null = null
  if (cover) {
    coverKey = `cover/${id}`
    await putFile(db, coverKey, cover, cover.type)
  }
  await db.query(
    `INSERT INTO books (id, title, author, description, category, pdf_key, cover_key, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
    [id, title, text(form, 'author'), text(form, 'description'), text(form, 'category'), `pdf/${id}.pdf`, coverKey, now],
  )
  const rows = await db.query(`${BOOK_SELECT} WHERE b.id = $2`, [c.get('userId'), id])
  return c.json(rows[0], 201)
})

app.patch('/api/books/:id', async (c) => {
  if (!isAdmin(c)) return adminOnly(c)
  const id = c.req.param('id')
  const db = sql(c)
  const existingRows = (await db.query('SELECT title, cover_key FROM books WHERE id = $1', [id])) as {
    title: string
    cover_key: string | null
  }[]
  const existing = existingRows[0]
  if (!existing) return c.json({ error: 'Book not found.' }, 404)

  const form = await c.req.formData()
  const cover = fileOf(form, 'cover')
  let coverKey = existing.cover_key
  if (cover) {
    if (!cover.type.startsWith('image/')) return c.json({ error: 'The cover must be an image.' }, 400)
    coverKey = `cover/${id}`
    await putFile(db, coverKey, cover, cover.type)
  } else if (form.get('removeCover') === '1' && coverKey) {
    await db.query('DELETE FROM book_files WHERE key = $1', [coverKey])
    coverKey = null
  }
  await db.query(
    `UPDATE books SET title = $2, author = $3, description = $4, category = $5, cover_key = $6, updated_at = $7
     WHERE id = $1`,
    [id, text(form, 'title') || existing.title, text(form, 'author'), text(form, 'description'), text(form, 'category'), coverKey, Date.now()],
  )
  const rows = await db.query(`${BOOK_SELECT} WHERE b.id = $2`, [c.get('userId'), id])
  return c.json(rows[0])
})

app.delete('/api/books/:id', async (c) => {
  if (!isAdmin(c)) return adminOnly(c)
  const id = c.req.param('id')
  const db = sql(c)
  const rows = (await db.query('SELECT pdf_key, cover_key FROM books WHERE id = $1', [id])) as {
    pdf_key: string
    cover_key: string | null
  }[]
  const row = rows[0]
  if (!row) return c.json({ error: 'Book not found.' }, 404)
  const keys = [row.pdf_key, ...(row.cover_key ? [row.cover_key] : [])]
  await db.transaction([
    db.query('DELETE FROM book_files WHERE key = ANY($1)', [keys]),
    db.query('DELETE FROM bookmarks WHERE book_id = $1', [id]),
    db.query('DELETE FROM highlights WHERE book_id = $1', [id]),
    db.query('DELETE FROM user_books WHERE book_id = $1', [id]),
    db.query('DELETE FROM books WHERE id = $1', [id]),
  ])
  return c.json({ ok: true })
})

// Reading status, rating, and last page, saved per signed-in user.
app.put('/api/books/:id/progress', async (c) => {
  const id = c.req.param('id')
  const userId = c.get('userId')
  const body = await c.req
    .json<{ status?: string; lastPage?: number; rating?: number | null }>()
    .catch(() => ({}) as { status?: string; lastPage?: number; rating?: number | null })
  const allowed = ['none', 'want', 'reading', 'finished']
  if (body.status !== undefined && !allowed.includes(body.status)) return c.json({ error: 'Unknown status.' }, 400)
  if (body.lastPage !== undefined && (!Number.isInteger(body.lastPage) || body.lastPage < 1)) {
    return c.json({ error: 'Page must be a whole number of 1 or more.' }, 400)
  }
  if (body.rating !== undefined && body.rating !== null && (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5)) {
    return c.json({ error: 'Rating must be between 1 and 5.' }, 400)
  }
  const db = sql(c)
  const exists = await db.query('SELECT 1 AS ok FROM books WHERE id = $1', [id])
  if (!exists[0]) return c.json({ error: 'Book not found.' }, 404)

  if (body.status === 'none') {
    await db.query('DELETE FROM user_books WHERE user_id = $1 AND book_id = $2', [userId, id])
    return c.json({ ok: true })
  }
  const hasRating = body.rating !== undefined
  await db.query(
    `INSERT INTO user_books (user_id, book_id, status, last_page, rating, updated_at)
     VALUES ($1, $2, COALESCE($3, 'reading'), COALESCE($4, 1), $5, $6)
     ON CONFLICT (user_id, book_id) DO UPDATE SET
       status = COALESCE($3, user_books.status),
       last_page = COALESCE($4, user_books.last_page),
       rating = CASE WHEN $7 THEN $5 ELSE user_books.rating END,
       updated_at = $6`,
    [userId, id, body.status ?? null, body.lastPage ?? null, body.rating ?? null, Date.now(), hasRating],
  )
  return c.json({ ok: true })
})

app.get('/api/books/:id/annotations', async (c) => {
  const id = c.req.param('id')
  const userId = c.get('userId')
  const db = sql(c)
  const [bookmarks, highlights] = await db.transaction([
    db.query(
      'SELECT id, book_id, page, note, created_at::float8 AS created_at FROM bookmarks WHERE user_id = $1 AND book_id = $2 ORDER BY page ASC, created_at ASC',
      [userId, id],
    ),
    db.query(
      'SELECT id, book_id, page, quote, color, note, created_at::float8 AS created_at FROM highlights WHERE user_id = $1 AND book_id = $2 ORDER BY page ASC, created_at ASC',
      [userId, id],
    ),
  ])
  return c.json({ bookmarks, highlights })
})

app.post('/api/books/:id/bookmarks', async (c) => {
  const id = c.req.param('id')
  const userId = c.get('userId')
  const body = await c.req.json<{ page?: number; note?: string }>().catch(() => ({}) as { page?: number; note?: string })
  if (!body.page || !Number.isInteger(body.page) || body.page < 1) {
    return c.json({ error: 'Page must be a whole number of 1 or more.' }, 400)
  }
  const db = sql(c)
  const exists = await db.query('SELECT 1 AS ok FROM books WHERE id = $1', [id])
  if (!exists[0]) return c.json({ error: 'Book not found.' }, 404)

  const bmId = crypto.randomUUID()
  const note = String(body.note ?? '').trim()
  const now = Date.now()
  await db.query(
    'INSERT INTO bookmarks (id, user_id, book_id, page, note, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
    [bmId, userId, id, body.page, note, now],
  )
  return c.json({ id: bmId, book_id: id, page: body.page, note, created_at: now }, 201)
})

app.delete('/api/books/:id/bookmarks/:bookmarkId', async (c) => {
  const db = sql(c)
  await db.query('DELETE FROM bookmarks WHERE id = $1 AND user_id = $2 AND book_id = $3', [
    c.req.param('bookmarkId'),
    c.get('userId'),
    c.req.param('id'),
  ])
  return c.json({ ok: true })
})

app.post('/api/books/:id/highlights', async (c) => {
  const id = c.req.param('id')
  const userId = c.get('userId')
  const body = await c.req
    .json<{ page?: number; quote?: string; color?: string; note?: string }>()
    .catch(() => ({}) as { page?: number; quote?: string; color?: string; note?: string })
  const quote = String(body.quote ?? '').trim()
  if (!body.page || !Number.isInteger(body.page) || body.page < 1) {
    return c.json({ error: 'Page must be a whole number of 1 or more.' }, 400)
  }
  if (!quote) return c.json({ error: 'Highlight text is required.' }, 400)
  const color = ['yellow', 'green', 'blue', 'pink'].includes(body.color ?? '') ? (body.color as string) : 'yellow'
  const db = sql(c)
  const exists = await db.query('SELECT 1 AS ok FROM books WHERE id = $1', [id])
  if (!exists[0]) return c.json({ error: 'Book not found.' }, 404)

  const hlId = crypto.randomUUID()
  const note = String(body.note ?? '').trim()
  const now = Date.now()
  await db.query(
    'INSERT INTO highlights (id, user_id, book_id, page, quote, color, note, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
    [hlId, userId, id, body.page, quote, color, note, now],
  )
  return c.json({ id: hlId, book_id: id, page: body.page, quote, color, note, created_at: now }, 201)
})

app.delete('/api/books/:id/highlights/:highlightId', async (c) => {
  const db = sql(c)
  await db.query('DELETE FROM highlights WHERE id = $1 AND user_id = $2 AND book_id = $3', [
    c.req.param('highlightId'),
    c.get('userId'),
    c.req.param('id'),
  ])
  return c.json({ ok: true })
})

app.post('/api/messages', async (c) => {
  const userId = c.get('userId')
  const body = await c.req
    .json<{ type?: string; subject?: string; body?: string }>()
    .catch(() => ({}) as { type?: string; subject?: string; body?: string })
  const type = ['request', 'help', 'feedback'].includes(body.type ?? '') ? (body.type as string) : 'request'
  const subject = String(body.subject ?? '').trim()
  const messageBody = String(body.body ?? '').trim()
  if (!subject || !messageBody) {
    return c.json({ error: 'Subject and message are required.' }, 400)
  }

  const db = sql(c)
  const userRows = (await db.query('SELECT email, name FROM users WHERE id = $1', [userId])) as {
    email: string
    name: string
  }[]
  const userEmail = userRows[0]?.email ?? ''
  const userName = userRows[0]?.name ?? ''
  const msgId = crypto.randomUUID()
  const now = Date.now()
  await db.query(
    `INSERT INTO messages (id, user_id, user_email, user_name, type, subject, body, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'open', $8)`,
    [msgId, userId, userEmail, userName, type, subject, messageBody, now],
  )
  return c.json(
    { id: msgId, user_id: userId, user_email: userEmail, user_name: userName, type, subject, body: messageBody, status: 'open', created_at: now },
    201,
  )
})

app.get('/api/messages', async (c) => {
  if (!isAdmin(c)) return adminOnly(c)
  const db = sql(c)
  const rows = await db.query(
    `SELECT id, user_id, user_email, user_name, type, subject, body, status, created_at::float8 AS created_at
     FROM messages
     ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, created_at DESC`,
  )
  return c.json(rows)
})

app.patch('/api/messages/:id', async (c) => {
  if (!isAdmin(c)) return adminOnly(c)
  const body = await c.req.json<{ status?: string }>().catch(() => ({}) as { status?: string })
  if (body.status !== 'open' && body.status !== 'resolved') {
    return c.json({ error: 'Status must be open or resolved.' }, 400)
  }
  const db = sql(c)
  await db.query('UPDATE messages SET status = $2 WHERE id = $1', [c.req.param('id'), body.status])
  return c.json({ ok: true })
})

app.delete('/api/messages/:id', async (c) => {
  if (!isAdmin(c)) return adminOnly(c)
  const db = sql(c)
  await db.query('DELETE FROM messages WHERE id = $1', [c.req.param('id')])
  return c.json({ ok: true })
})

app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'Something went wrong on the server.' }, 500)
})

export default app
