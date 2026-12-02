'use client'

import { useRef, useState, type FormEvent } from 'react'
import { Button, CheckIcon, Field } from '@/components/site'
import { CONTACT_SECTION as COPY } from '@/content/home'

/** Homepage contact form → POST /api/contact { name, email, message } */
export function ContactForm() {
  const trapRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message, website: trapRef.current?.value ?? '' }),
      })
      if (!res.ok) throw new Error()
      setSent(true)
      setName('')
      setEmail('')
      setMessage('')
    } catch {
      setError(COPY.error)
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <p className="home-contact-done" role="status">
        <CheckIcon size={24} />
        <span>{COPY.success}</span>
      </p>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="home-contact-form">
      {/* Bots fill every field; people never see this one. The server drops a message that has it. */}
      <input ref={trapRef} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />
      <div className="home-contact-row">
        <Field
          label={COPY.fields.name}
          name="name"
          autoComplete="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Field
          label={COPY.fields.email}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <Field
        as="textarea"
        label={COPY.fields.message}
        name="message"
        rows={5}
        required
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      <div className="home-contact-actions">
        <Button type="submit" arrow disabled={loading}>
          {loading ? COPY.sending : COPY.submit}
        </Button>
        {error && (
          <p className="ng-field-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </form>
  )
}
