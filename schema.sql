CREATE TABLE IF NOT EXISTS books (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  author      TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  category    TEXT NOT NULL DEFAULT '',
  pdf_key     TEXT NOT NULL,
  cover_key   TEXT,
  created_at  BIGINT NOT NULL,
  updated_at  BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_books (
  user_id    TEXT NOT NULL,
  book_id    TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'reading',
  last_page  INTEGER NOT NULL DEFAULT 1,
  rating     INTEGER,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  book_id    TEXT NOT NULL,
  page       INTEGER NOT NULL,
  note       TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS highlights (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  book_id    TEXT NOT NULL,
  page       INTEGER NOT NULL,
  quote      TEXT NOT NULL,
  color      TEXT NOT NULL DEFAULT 'yellow',
  note       TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS book_files (
  key          TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data         BYTEA NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,
  email      TEXT NOT NULL DEFAULT '',
  name       TEXT NOT NULL DEFAULT '',
  image_url  TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  last_seen  BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  user_email TEXT NOT NULL DEFAULT '',
  user_name  TEXT NOT NULL DEFAULT '',
  type       TEXT NOT NULL DEFAULT 'request',
  subject    TEXT NOT NULL,
  body       TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'open',
  created_at BIGINT NOT NULL
);
