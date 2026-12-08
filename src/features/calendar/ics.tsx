import { useState } from 'react'
import { Button, Sheet, toast } from '@/ui'
import { haptic, inTelegram, isMobileClient, openExternal } from '@/tg/telegram'

export interface IcsFile {
  filename: string
  body: string
  /** Optional link that adds the single event without a file. */
  googleUrl?: string | null
}

/**
 * Hands a calendar file to the reader. A browser downloads it. Telegram's mobile web view cannot
 * save a blob, so there the system share sheet is tried first; when neither works the caller shows
 * the file as text (IcsFallbackSheet).
 */
export async function deliverIcs(file: IcsFile): Promise<'downloaded' | 'shared' | 'fallback'> {
  if (inTelegram && isMobileClient) {
    try {
      const f = new File([file.body], file.filename, { type: 'text/calendar' })
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f] })
        return 'shared'
      }
    } catch (err) {
      // The reader closed the share sheet: nothing more to do.
      if ((err as DOMException)?.name === 'AbortError') return 'shared'
    }
    return 'fallback'
  }
  try {
    const blob = new Blob([file.body], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = file.filename
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    return 'downloaded'
  } catch {
    return 'fallback'
  }
}

/** State + handler: run `send(file)`; render `fallback` (a sheet) somewhere in the tree. */
export function useIcs() {
  const [file, setFile] = useState<IcsFile | null>(null)
  const send = async (next: IcsFile) => {
    const result = await deliverIcs(next)
    if (result === 'downloaded') {
      haptic.success()
      toast(`${next.filename} saved`)
    } else if (result === 'fallback') {
      setFile(next)
    }
  }
  return { send, fallback: <IcsFallbackSheet file={file} onClose={() => setFile(null)} /> }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}

function IcsFallbackSheet({ file, onClose }: { file: IcsFile | null; onClose: () => void }) {
  return (
    <Sheet
      open={!!file}
      onClose={onClose}
      title={file?.filename}
      footer={
        <div className="flex gap-2">
          {file?.googleUrl && (
            <Button variant="ink" className="flex-1" onClick={() => openExternal(file.googleUrl!)}>
              Open in Google Calendar
            </Button>
          )}
          <Button
            variant="primary"
            className="flex-1"
            onClick={async () => {
              if (!file) return
              if (await copyText(file.body)) {
                haptic.success()
                toast('Calendar file copied as text')
                onClose()
              } else {
                haptic.error()
                toast('Could not copy. Select the text and copy it by hand.')
              }
            }}
          >
            Copy as text
          </Button>
        </div>
      }
    >
      <p className="mb-3 text-[13.5px] leading-snug text-muted-foreground">
        This app cannot save files here. Copy the calendar file as text and save it as <span className="font-mono text-[12.5px] text-foreground/85">{file?.filename}</span>, then open it with your calendar.
      </p>
      <pre className="max-h-[38dvh] overflow-auto whitespace-pre-wrap break-all rounded-[3px] border border-border bg-card p-3 font-mono text-[11px] leading-relaxed text-foreground/80 select-all">{file?.body}</pre>
    </Sheet>
  )
}
