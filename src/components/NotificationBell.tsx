'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'

type Message = {
  id: string
  subject: string
  body: string
  is_read: boolean
  created_at: string
}

const REFRESH_MS = 60_000

const dateFormat = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/**
 * Bell in the site header for signed-in users: in-site messages sent from the admin.
 * Opening the panel marks everything as read.
 */
export default function NotificationBell() {
  const { user } = useAuth()
  const userId = user?.id
  const [messages, setMessages] = useState<Message[]>([])
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const unread = messages.filter((m) => !m.is_read).length

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/messages', { cache: 'no-store' })
      if (!response.ok) return
      const data = (await response.json()) as { messages?: Message[] }
      setMessages(data.messages ?? [])
    } catch {
      // Offline or a passing error: keep what we have and try again on the next tick.
    }
  }, [])

  useEffect(() => {
    if (!userId) return
    const first = setTimeout(load, 0)
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, REFRESH_MS)
    return () => {
      clearTimeout(first)
      clearInterval(interval)
    }
  }, [userId, load])

  const close = useCallback(() => {
    setOpen(false)
    // Everything in the panel has now been seen (it was marked read on the server when the panel opened).
    setMessages((prev) => prev.map((m) => (m.is_read ? m : { ...m, is_read: true })))
  }, [])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      close()
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, close])

  const openPanel = () => {
    setOpen(true)
    if (unread === 0) return
    // If this fails the messages simply come back as unread on the next refresh.
    fetch('/api/messages', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAllRead: true }),
    }).catch(() => {})
  }

  if (!userId) return null

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        className="relative flex h-11 w-11 items-center justify-center text-ink"
        aria-label={unread > 0 ? `הודעות, ${unread} שלא נקראו` : 'הודעות'}
        aria-expanded={open}
        aria-controls="site-messages"
        onClick={open ? close : openPanel}
      >
        <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" aria-hidden="true" focusable="false">
          <path d="M3.5 11.5V7a4.5 4.5 0 0 1 9 0v4.5M2 11.5h12M6.5 13.5a1.5 1.5 0 0 0 3 0" strokeWidth="1.25" />
        </svg>
        {unread > 0 && (
          <span
            className="absolute end-0.5 top-1 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center bg-gold px-1 text-[0.6875rem] font-medium leading-none text-ink"
            aria-hidden="true"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          id="site-messages"
          role="region"
          aria-label="הודעות"
          className="fixed inset-x-4 top-header z-[70] border border-ink bg-chalk text-ink sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-[22rem]"
        >
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
            <p className="type-label">הודעות</p>
            <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={close}>
              סגירה
            </button>
          </div>
          {messages.length === 0 ? (
            <p className="px-5 py-8 text-[0.9375rem] text-ink-soft">אין הודעות חדשות.</p>
          ) : (
            <ul className="max-h-[min(24rem,60svh)] overflow-y-auto overscroll-contain">
              {messages.map((message) => (
                <li key={message.id} className="border-b border-line px-5 py-4 last:border-b-0">
                  <p className="flex items-baseline gap-2 font-medium leading-snug">
                    {!message.is_read && (
                      <>
                        <span className="h-2 w-2 flex-none translate-y-[-1px] bg-gold" aria-hidden="true" />
                        <span className="sr-only">חדש: </span>
                      </>
                    )}
                    <span className="min-w-0 break-words">{message.subject}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">{message.body}</p>
                  <p className="mt-2 text-xs text-muted">{dateFormat.format(new Date(message.created_at))}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
