import { useStore } from './store'
import { useSystemScheme } from '@/tg/telegram'

/** The scheme in effect: the reader's choice, else Telegram's (or the OS in a browser). */
export function useScheme(): 'light' | 'dark' {
  const choice = useStore((s) => s.settings.theme)
  const system = useSystemScheme()
  return choice === 'system' ? system : choice
}
