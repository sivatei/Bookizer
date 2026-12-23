import { Hono } from 'hono'
import type { Context } from 'hono'
import { verifyToken } from '@clerk/backend'

type Bindings = {
  DB: D1Database
  BUCKET: R2Bucket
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

const isAdmin = (c: Ctx) => !!c.env.ADMIN_USER_ID && c.get('userId') === c.env.ADMIN_USER_ID
const adminOnly = (c: Ctx) => c.json({ error: 'Only the library admin can do this.' }, 403)

const BOOK_SELECT = `
  SELECT b.id, b.title, b.author, b.description, b.category, b.created_at, b.updated_at,
         (b.cover_key IS NOT NULL) AS has_cover, ub.status, ub.last_page
  FROM books b
  LEFT JOIN user_books ub ON ub.book_id = b.id AND ub.user_id = ?1`

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()
const fileOf = (form: FormData, name: string) => {
  const v = form.get(name)
  return v instanceof File && v.size > 0 ? v : null
}

app.get('/api/me', (c) => c.json({ userId: c.get('userId'), isAdmin: isAdmin(c) }))

app.get('/api/books', async (c) => {
  const { results } = await c.env.DB.prepare(`${BOOK_SELECT} ORDER BY b.created_at DESC`)
    .bind(c.get('userId'))
    .all()
  return c.json(results)
})

app.get('/api/books/:id', async (c) => {
  const book = await c.env.DB.prepare(`${BOOK_SELECT} WHERE b.id = ?2`)
    .bind(c.get('userId'), c.req.param('id'))
    .first()
  return book ? c.json(book) : c.json({ error: 'Book not found.' }, 404)
})

async function streamFile(c: Ctx, column: 'pdf_key' | 'cover_key', cache: string) {
  const row = await c.env.DB.prepare(`SELECT ${column} AS k FROM books WHERE id = ?1`)
    .bind(c.req.param('id'))
    .first<{ k: string | null }>()
  if (!row?.k) return c.json({ error: 'File not found.' }, 404)
  const obj = await c.env.BUCKET.get(row.k)
  if (!obj) return c.json({ error: 'File not found.' }, 404)
  const headers = new Headers()
  obj.writeHttpMetadata(headers)
  headers.set('Cache-Control', cache)
  return new Response(obj.body, { headers })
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
  await c.env.BUCKET.put(`pdf/${id}.pdf`, pdf, { httpMetadata: { contentType: 'application/pdf' } })
  let coverKey: string | null = null
  if (cover) {
    coverKey = `cover/${id}`
    await c.env.BUCKET.put(coverKey, cover, { httpMetadata: { contentType: cover.type } })
  }
  await c.env.DB.prepare(
    `INSERT INTO books (id, title, author, description, category, pdf_key, cover_key, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)`,
  )
    .bind(id, title, text(form, 'author'), text(form, 'description'), text(form, 'category'), `pdf/${id}.pdf`, coverKey, now)
    .run()
  const book = await c.env.DB.prepare(`${BOOK_SELECT} WHERE b.id = ?2`).bind(c.get('userId'), id).first()
  return c.json(book, 201)
})

app.patch('/api/books/:id', async (c) => {
  if (!isAdmin(c)) return adminOnly(c)
  const id = c.req.param('id')
  const existing = await c.env.DB.prepare('SELECT title, cover_key FROM books WHERE id = ?1')
    .bind(id)
    .first<{ title: string; cover_key: string | null }>()
  if (!existing) return c.json({ error: 'Book not found.' }, 404)

  const form = await c.req.formData()
  const cover = fileOf(form, 'cover')
  let coverKey = existing.cover_key
  if (cover) {
    if (!cover.type.startsWith('image/')) return c.json({ error: 'The cover must be an image.' }, 400)
    coverKey = `cover/${id}`
    await c.env.BUCKET.put(coverKey, cover, { httpMetadata: { contentType: cover.type } })
  } else if (form.get('removeCover') === '1' && coverKey) {
    await c.env.BUCKET.delete(coverKey)
    coverKey = null
  }
  await c.env.DB.prepare(
    `UPDATE books SET title = ?2, author = ?3, description = ?4, category = ?5, cover_key = ?6, updated_at = ?7
     WHERE id = ?1`,
  )
    .bind(id, text(form, 'title') || existing.title, text(form, 'author'), text(form, 'description'), text(form, 'category'), coverKey, Date.now())
    .run()
  const book = await c.env.DB.prepare(`${BOOK_SELECT} WHERE b.id = ?2`).bind(c.get('userId'), id).first()
  return c.json(book)
})

app.delete('/api/books/:id', async (c) => {
  if (!isAdmin(c)) return adminOnly(c)
  const id = c.req.param('id')
  const row = await c.env.DB.prepare('SELECT pdf_key, cover_key FROM books WHERE id = ?1')
    .bind(id)
    .first<{ pdf_key: string; cover_key: string | null }>()
  if (!row) return c.json({ error: 'Book not found.' }, 404)
  await c.env.BUCKET.delete([row.pdf_key, ...(row.cover_key ? [row.cover_key] : [])])
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM user_books WHERE book_id = ?1').bind(id),
    c.env.DB.prepare('DELETE FROM books WHERE id = ?1').bind(id),
  ])
  return c.json({ ok: true })
})

// Reading status and last page, saved per signed-in user.
app.put('/api/books/:id/progress', async (c) => {
  const id = c.req.param('id')
  const userId = c.get('userId')
  const body = await c.req.json<{ status?: string; lastPage?: number }>().catch(() => ({}) as { status?: string; lastPage?: number })
  const allowed = ['none', 'want', 'reading', 'finished']
  if (body.status !== undefined && !allowed.includes(body.status)) return c.json({ error: 'Unknown status.' }, 400)
  if (body.lastPage !== undefined && (!Number.isInteger(body.lastPage) || body.lastPage < 1)) {
    return c.json({ error: 'Page must be a whole number of 1 or more.' }, 400)
  }
  const exists = await c.env.DB.prepare('SELECT 1 AS ok FROM books WHERE id = ?1').bind(id).first()
  if (!exists) return c.json({ error: 'Book not found.' }, 404)

  if (body.status === 'none') {
    await c.env.DB.prepare('DELETE FROM user_books WHERE user_id = ?1 AND book_id = ?2').bind(userId, id).run()
    return c.json({ ok: true })
  }
  await c.env.DB.prepare(
    `INSERT INTO user_books (user_id, book_id, status, last_page, updated_at)
     VALUES (?1, ?2, COALESCE(?3, 'reading'), COALESCE(?4, 1), ?5)
     ON CONFLICT(user_id, book_id) DO UPDATE SET
       status = COALESCE(?3, status), last_page = COALESCE(?4, last_page), updated_at = ?5`,
  )
    .bind(userId, id, body.status ?? null, body.lastPage ?? null, Date.now())
    .run()
  return c.json({ ok: true })
})

app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'Something went wrong on the server.' }, 500)
})

export default app
