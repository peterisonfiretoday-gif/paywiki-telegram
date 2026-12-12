import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import './styles.css'
import { initTelegram, setHapticsEnabled } from '@/tg/telegram'
import { getState, hydrateFromCloud } from '@/lib/store'
import { preload } from '@/lib/data'
import { startSession } from '@/lib/session'
import { router } from '@/app/router'

initTelegram()
setHapticsEnabled(getState().settings.haptics)
void hydrateFromCloud()
preload()
startSession()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
