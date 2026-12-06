import './fonts'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { nativeShell, watchBackButton } from './lib/native'
import { applyTheme, readTheme } from './lib/theme'
import { initSession } from './sync/session'
import { supabase } from './sync/supabase'
import { supabaseRemote } from './sync/supabaseRemote'

applyTheme(readTheme())

// The single-file preview cannot reach a server from inside its frame, so it stays on-device only.
const server = import.meta.env.MODE === 'preview' ? null : supabase
initSession(server, (userId) => supabaseRemote(server!, userId), nativeShell())
watchBackButton()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
