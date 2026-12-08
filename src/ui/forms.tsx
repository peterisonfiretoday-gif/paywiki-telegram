import { type ReactNode, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes, useId } from 'react'
import { Search, X, Check } from 'lucide-react'
import { cx } from '@/lib/format'
import { haptic } from '@/tg/telegram'

const control =
  'w-full rounded-[3px] border border-input bg-card px-3 py-2.5 text-[16px] text-foreground placeholder:text-muted-foreground/80 outline-none focus:border-accent disabled:opacity-50'

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  required?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cx('block space-y-1.5', className)}>
      <span className="block font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
        {label}
        {required && <span className="text-accent"> *</span>}
      </span>
      {children}
      {error ? <span className="block text-[12.5px] text-destructive">{error}</span> : hint ? <span className="block text-[12.5px] text-muted-foreground">{hint}</span> : null}
    </label>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(control, props.className)} />
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={4} {...props} className={cx(control, 'resize-y leading-snug', props.className)} />
}

export function Select({ children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <select {...props} className={cx(control, 'appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9', props.className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23808891' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
        ...props.style,
      }}
    >
      {children}
    </select>
  )
}

export function Checkbox({ checked, onChange, children, className }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => {
        haptic.select()
        onChange(!checked)
      }}
      className={cx('flex w-full items-start gap-3 text-left', className)}
    >
      <span
        className={cx(
          'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] border transition-colors',
          checked ? 'border-foreground bg-foreground text-background' : 'border-input bg-card',
        )}
      >
        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />}
      </span>
      <span className="min-w-0 text-[14px] leading-snug text-foreground/90">{children}</span>
    </button>
  )
}

/** Monochrome switch, as on the site (checked = ink, never accent). */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        haptic.select()
        onChange(!checked)
      }}
      className={cx('relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors', checked ? 'border-foreground bg-foreground' : 'border-input bg-secondary')}
    >
      <span className={cx('inline-block h-5 w-5 rounded-full transition-transform', checked ? 'translate-x-[22px] bg-background' : 'translate-x-[3px] bg-muted-foreground/70')} />
    </button>
  )
}

/** A settings row: label and description on the left, a switch on the right. */
export function SwitchRow({ title, description, checked, onChange }: { title: string; description?: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 px-3 py-3">
      <div className="min-w-0">
        <div className="text-[15px] font-medium leading-snug">{title}</div>
        {description && <div className="mt-0.5 text-[13px] text-muted-foreground leading-snug">{description}</div>}
      </div>
      <Switch checked={checked} onChange={onChange} label={title} />
    </div>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  autoFocus,
  onSubmit,
  className,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  autoFocus?: boolean
  onSubmit?: () => void
  className?: string
}) {
  const id = useId()
  return (
    <form
      role="search"
      className={cx('relative', className)}
      onSubmit={(e) => {
        e.preventDefault()
        ;(document.activeElement as HTMLElement | null)?.blur?.()
        onSubmit?.()
      }}
    >
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        id={id}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cx(control, 'pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden')}
      />
      {value && (
        <button type="button" aria-label="Clear" onClick={() => onChange('')} className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-muted-foreground">
          <X className="h-4 w-4" aria-hidden />
        </button>
      )}
    </form>
  )
}
