import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Check, HelpCircle, Inbox, RotateCcw, Send, Trash2, X } from 'lucide-react'
import { api, MessageType, UserMessage } from '../api'

const TYPE_LABELS: Record<MessageType, string> = {
  request: 'Book request',
  help: 'Help / Support',
  feedback: 'Feedback',
}

export default function ContactControls({ isAdmin }: { isAdmin: boolean }) {
  const contactDialog = useRef<HTMLDialogElement>(null)
  const inboxDialog = useRef<HTMLDialogElement>(null)

  const [type, setType] = useState<MessageType>('request')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [sendError, setSendError] = useState('')

  const [messages, setMessages] = useState<UserMessage[]>([])
  const [inboxFilter, setInboxFilter] = useState<'all' | 'open' | 'resolved'>('all')
  const [inboxLoading, setInboxLoading] = useState(false)
  const [inboxError, setInboxError] = useState('')

  const loadMessages = useCallback(async () => {
    if (!isAdmin) return
    setInboxLoading(true)
    setInboxError('')
    try {
      setMessages(await api.messages())
    } catch (e) {
      setInboxError((e as Error).message)
    } finally {
      setInboxLoading(false)
    }
  }, [isAdmin])

  useEffect(() => {
    if (isAdmin) loadMessages()
    else setMessages([])
  }, [isAdmin, loadMessages])

  const openCount = messages.filter((m) => m.status === 'open').length
  const visibleMessages = messages.filter((m) => inboxFilter === 'all' || m.status === inboxFilter)

  function openContact() {
    setSent(false)
    setSendError('')
    contactDialog.current?.showModal()
  }

  function openInbox() {
    loadMessages()
    inboxDialog.current?.showModal()
  }

  async function submitMessage(e: FormEvent) {
    e.preventDefault()
    setSending(true)
    setSendError('')
    try {
      const created = await api.sendMessage({ type, subject, body })
      setSubject('')
      setBody('')
      setSent(true)
      if (isAdmin) setMessages((prev) => [created, ...prev])
    } catch (err) {
      setSendError((err as Error).message)
    } finally {
      setSending(false)
    }
  }

  async function toggleStatus(m: UserMessage) {
    const next = m.status === 'open' ? 'resolved' : 'open'
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, status: next } : x)))
    try {
      await api.updateMessageStatus(m.id, next)
    } catch (err) {
      setInboxError((err as Error).message)
      loadMessages()
    }
  }

  async function removeMessage(id: string) {
    setMessages((prev) => prev.filter((x) => x.id !== id))
    try {
      await api.deleteMessage(id)
    } catch (err) {
      setInboxError((err as Error).message)
      loadMessages()
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn ghost icon-btn"
        onClick={openContact}
        title="Request a book or get help"
        aria-label="Request a book or get help"
      >
        <HelpCircle size={18} aria-hidden="true" />
      </button>

      {isAdmin && (
        <button
          type="button"
          className="btn ghost icon-btn inbox-btn"
          onClick={openInbox}
          title="User messages & book requests"
          aria-label={`User messages (${openCount} open)`}
        >
          <Inbox size={18} aria-hidden="true" />
          {openCount > 0 && <span className="inbox-badge">{openCount}</span>}
        </button>
      )}

      <dialog
        ref={contactDialog}
        className="dialog"
        aria-labelledby="contact-dialog-title"
        onClick={(e) => e.target === contactDialog.current && contactDialog.current.close()}
      >
        <div className="theme-head">
          <h2 id="contact-dialog-title">Request a Book or Help</h2>
          <button
            type="button"
            className="btn ghost icon-btn"
            onClick={() => contactDialog.current?.close()}
            aria-label="Close"
            title="Close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {sent ? (
          <div style={{ display: 'grid', gap: '1rem' }}>
            <p className="note" style={{ margin: 0 }}>
              Your message has been sent to the library admin.
            </p>
            <div className="actions">
              <button type="button" className="btn ghost" onClick={() => setSent(false)}>
                Send another
              </button>
              <button type="button" className="btn primary" onClick={() => contactDialog.current?.close()}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submitMessage}>
            <label>
              Topic
              <select value={type} onChange={(e) => setType(e.target.value as MessageType)}>
                <option value="request">Book request</option>
                <option value="help">Help / Support</option>
                <option value="feedback">General feedback</option>
              </select>
            </label>
            <label>
              {type === 'request' ? 'Book title / Subject' : 'Subject'}
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={type === 'request' ? 'e.g. Designing Data-Intensive Applications' : 'How can we help?'}
                required
              />
            </label>
            <label>
              Details
              <textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={type === 'request' ? 'Author, edition, or any helpful notes…' : 'Describe your question or issue…'}
                required
              />
            </label>
            {sendError && <p className="error" role="alert">{sendError}</p>}
            <div className="actions">
              <button type="button" className="btn ghost" onClick={() => contactDialog.current?.close()} disabled={sending}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={sending}>
                <Send size={15} aria-hidden="true" />
                <span>{sending ? 'Sending…' : 'Send message'}</span>
              </button>
            </div>
          </form>
        )}
      </dialog>

      {isAdmin && (
        <dialog
          ref={inboxDialog}
          className="dialog rect-dialog"
          aria-labelledby="inbox-dialog-title"
          onClick={(e) => e.target === inboxDialog.current && inboxDialog.current.close()}
        >
          <div className="theme-head">
            <h2 id="inbox-dialog-title">Messages &amp; Book Requests</h2>
            <button
              type="button"
              className="btn ghost icon-btn"
              onClick={() => inboxDialog.current?.close()}
              aria-label="Close"
              title="Close"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="theme-pills" style={{ marginBottom: '1rem' }} role="group" aria-label="Filter messages">
            {(['all', 'open', 'resolved'] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={`pill ${inboxFilter === f ? 'on' : ''}`}
                onClick={() => setInboxFilter(f)}
              >
                {f[0].toUpperCase() + f.slice(1)}
                {f === 'open' && openCount > 0 ? ` (${openCount})` : ''}
              </button>
            ))}
          </div>

          {inboxError && <p className="error" role="alert">{inboxError}</p>}
          {inboxLoading && <p className="note">Loading messages…</p>}
          {!inboxLoading && visibleMessages.length === 0 && (
            <p className="note">No messages in this view.</p>
          )}

          <ul className="msg-list">
            {visibleMessages.map((m) => (
              <li key={m.id} className={`msg-card ${m.status === 'resolved' ? 'resolved' : ''}`}>
                <div className="msg-top">
                  <div className="msg-badges">
                    <span className="details-badge">{TYPE_LABELS[m.type] ?? m.type}</span>
                    <span className={`msg-status ${m.status}`}>{m.status}</span>
                  </div>
                  <span className="note" style={{ fontSize: '.78rem' }}>
                    {new Date(m.created_at).toLocaleDateString()}
                  </span>
                </div>
                <strong className="msg-subject">{m.subject}</strong>
                <p className="msg-body">{m.body}</p>
                <div className="msg-foot">
                  <span className="note" style={{ fontSize: '.8rem' }}>
                    From: {m.user_name || m.user_email || m.user_id}
                    {m.user_name && m.user_email ? ` (${m.user_email})` : ''}
                  </span>
                  <div className="msg-actions">
                    <button type="button" className="btn ghost" onClick={() => toggleStatus(m)}>
                      {m.status === 'open' ? (
                        <>
                          <Check size={14} aria-hidden="true" />
                          <span>Resolve</span>
                        </>
                      ) : (
                        <>
                          <RotateCcw size={14} aria-hidden="true" />
                          <span>Reopen</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="btn ghost danger-btn"
                      onClick={() => removeMessage(m.id)}
                      aria-label="Delete message"
                      title="Delete"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </dialog>
      )}
    </>
  )
}
