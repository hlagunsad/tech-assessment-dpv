import { useEffect, useState } from 'react'
import { KitPreview } from '@/components/features/KitPreview'
import { AppShell } from '@/components/layout/AppShell'
import { fetchApiHealth, type ApiHealth } from '@/services/health'

// Placeholder screen: proves the client reaches the API and shows the shared components (TAH-12).
// Replaced by the real screens (Sign In, Dashboard, Trips) in later cards.
export function HomePage() {
  const [api, setApi] = useState<ApiHealth | 'checking'>('checking')

  useEffect(() => {
    fetchApiHealth().then(setApi)
  }, [])

  return (
    <AppShell>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">Component preview</h1>
          <p className="text-sm text-muted-foreground">
            API:{' '}
            {api === 'checking' && 'checking…'}
            {api === 'ok' && <span className="font-medium text-success">connected</span>}
            {api === 'down' && (
              <span className="font-medium text-destructive">not reachable (is the server running?)</span>
            )}
          </p>
        </div>
        <KitPreview />
      </div>
    </AppShell>
  )
}
