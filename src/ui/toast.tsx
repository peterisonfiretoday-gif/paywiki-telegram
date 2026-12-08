import { useSyncExternalStore } from 'react'

interface Toast {
  id: number
  text: string
}
let toasts: Toast[] = []
let seq = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

/** A short confirmation at the bottom of the screen ("Added to cart", "Reference copied"). */
export function toast(text: string, ms = 2200) {
  const id = ++seq
  toasts = [...toasts.slice(-1), { id, text }]
  emit()
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id)
    emit()
  }, ms)
}

export function Toaster() {
  const list = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => toasts,
  )
  if (!list.length) return null
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[70] flex flex-col items-center gap-2 px-4"
      style={{ bottom: 'calc(var(--tabbar-h) + var(--action-h) + var(--safe-bottom) + 12px)' }}
      role="status"
      aria-live="polite"
    >
      {list.map((t) => (
        <div key={t.id} className="ink-plate anim-fade max-w-[92%] rounded-[3px] px-3.5 py-2.5 text-[13.5px] leading-snug">
          {t.text}
        </div>
      ))}
    </div>
  )
}
