import { useEffect, useState } from 'react'
import { api, Book } from '../api'

function hue(text: string) {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
}

export default function Cover({ book }: { book: Book }) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!book.has_cover) {
      setUrl(null)
      return
    }
    let alive = true
    let objectUrl: string | null = null
    api
      .coverBlob(book.id)
      .then((blob) => {
        if (!alive) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch(() => setUrl(null))
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [book.id, book.has_cover, book.updated_at])

  if (url) return <img className="cover" src={url} alt="" loading="lazy" />
  return (
    <div className="cover fallback" style={{ background: `hsl(${hue(book.title)} 26% 30%)` }} aria-hidden="true">
      <span>{book.title}</span>
    </div>
  )
}
