import { useEffect } from 'react'

/** A toast with one action. The shared toast() has no action slot, so the account area keeps its own. */
export function UndoBar({ text, onUndo, onDone, ms = 5000 }: { text: string; onUndo: () => void; onDone: () => void; ms?: number }) {
  useEffect(() => {
    const t = setTimeout(onDone, ms)
    return () => clearTimeout(t)
  }, [text, onDone, ms])
  return (
    <div className="fixed inset-x-0 z-[70] flex justify-center px-4" style={{ bottom: 'calc(var(--tabbar-h) + var(--action-h) + var(--safe-bottom) + 60px)' }} role="status" aria-live="polite">
      <div className="ink-plate anim-fade flex max-w-[92%] items-center gap-3 rounded-[3px] py-1 pl-3.5 pr-1 text-[13.5px] leading-snug">
        <span className="min-w-0 truncate">{text}</span>
        <button type="button" onClick={onUndo} className="min-h-9 shrink-0 rounded-[3px] px-2.5 font-medium underline underline-offset-2">
          Undo
        </button>
      </div>
    </div>
  )
}
