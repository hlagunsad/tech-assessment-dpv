import { Navigate, Outlet } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { AccountActions, MainNav } from '@/components/layout/TopBar'
import { useAuth } from '@/hooks/useAuth'

/**
 * Wraps every signed-in page. A signed-out visitor goes to Sign In; while the session is still being
 * checked nothing is shown, so no page or data flashes up. This guard is for the person's experience only:
 * the API checks the sign-in and role on every request regardless (TAH-16).
 */
export function SignedInLayout() {
  const { status } = useAuth()

  if (status === 'loading') return null
  if (status === 'signed-out') return <Navigate to="/login" replace />

  return (
    <AppShell nav={<MainNav />} actions={<AccountActions />}>
      <Outlet />
    </AppShell>
  )
}
