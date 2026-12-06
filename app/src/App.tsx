import { HashRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ErrorBoundary } from './components/ErrorBoundary'
import { AppPage } from './pages/AppPage'
import { Landing } from './pages/Landing'
import { Legal } from './pages/Legal'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/app/:sectorKey?/:ideaId?" element={<AppPage />} />
      <Route path="/legal" element={<Legal />} />
      <Route path="/privacy" element={<Legal />} />
      <Route path="/terms" element={<Legal />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

/** Hash addresses (#/app/…) work on any static host and inside an app wrapper without server set-up. */
export default function App() {
  // The single-file preview runs inside a frame whose address must not change, so it keeps the route in memory.
  const Router = import.meta.env.MODE === 'preview' ? MemoryRouter : HashRouter
  return (
    <ErrorBoundary>
      <Router>
        <AppRoutes />
      </Router>
    </ErrorBoundary>
  )
}
