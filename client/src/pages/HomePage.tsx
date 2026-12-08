import { useEffect, useState } from 'react'
import { fetchApiHealth, type ApiHealth } from '@/services/health'

// Placeholder screen for the scaffold: proves the client can reach the API.
// Replaced by the real screens (Sign In, Dashboard, Trips) in later cards.
export function HomePage() {
  const [api, setApi] = useState<ApiHealth | 'checking'>('checking')

  useEffect(() => {
    fetchApiHealth().then(setApi)
  }, [])

  return (
    <main style={{ padding: 'var(--space-8)' }}>
      <h1>Transportation Operations Dashboard</h1>
      <p>
        API:{' '}
        {api === 'checking' && 'checking…'}
        {api === 'ok' && <span style={{ color: 'var(--color-ok)' }}>connected</span>}
        {api === 'down' && (
          <span style={{ color: 'var(--color-error)' }}>not reachable (is the server running?)</span>
        )}
      </p>
    </main>
  )
}
