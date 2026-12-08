import { useRef } from 'react'
import { haptic } from '@/tg/telegram'

/** Logo upload: PNG, WebP or SVG up to 1 MB, with a small preview (the site's LogoField). */
export function LogoField({ fileName, previewUrl, error, onPick, onRemove }: { fileName: string; previewUrl: string; error: string; onPick: (file: File) => void; onRemove: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-1.5">
      <label htmlFor="brand-logo" className="block font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
        Logo
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="min-h-10 rounded-[3px] border border-border bg-card px-3 text-[13px] active:bg-secondary"
          onClick={() => {
            haptic.tap()
            inputRef.current?.click()
          }}
        >
          Upload logo
        </button>
        <input
          ref={inputRef}
          id="brand-logo"
          type="file"
          accept="image/png,image/webp,image/svg+xml"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) onPick(file)
          }}
        />
        {previewUrl ? <img src={previewUrl} alt="" className="logo-tile h-10 w-auto max-w-[120px] rounded-[3px] border border-border object-contain p-1" /> : null}
        {fileName ? <span className="min-w-0 max-w-[40%] truncate text-[13px] text-muted-foreground">{fileName}</span> : null}
        {previewUrl || fileName ? (
          <button type="button" className="min-h-9 text-[13px] underline underline-offset-2" onClick={onRemove}>
            Remove
          </button>
        ) : null}
      </div>
      {error ? <p className="text-[12.5px] text-destructive">{error}</p> : null}
    </div>
  )
}
