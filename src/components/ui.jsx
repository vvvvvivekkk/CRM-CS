// Small reusable building blocks.
import { useEffect, useRef } from 'react'
import { initials } from '../lib/fields'

export function Avatar({ name, color = 'lilac', size = 'md' }) {
  return <span className={`avatar avatar-${size} bg-${color}`} aria-hidden="true">{initials(name)}</span>
}

// Modal built on the native <dialog>, so Esc closes it and focus is trapped by the browser.
export function Modal({ open, onClose, title, children, wide }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? 'modal-wide' : ''}`}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {open && (
        <div className="modal-body">
          <header className="modal-head">
            <h2>{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  )
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <div className="empty-blob" aria-hidden="true" />
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  )
}

// 0–5 dots, used for research / coding level
export function Dots({ value, max = 5, label }) {
  return (
    <span className="dots" title={`${label}: ${value}/${max}`} aria-label={`${label} ${value} of ${max}`}>
      {Array.from({ length: max }, (_, i) => <i key={i} className={i < value ? 'on' : ''} />)}
    </span>
  )
}

export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

export function Toast({ toast }) {
  if (!toast) return null
  return <div className="toast" role="status" key={toast.at}>{toast.text}</div>
}
