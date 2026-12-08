import { Navigate, Outlet } from 'react-router'
import { Notice } from '@/components/features/Notice'
import { AppShell } from '@/components/layout/AppShell'
import { AccountActions, MainNav } from '@/components/layout/TopBar'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'

/**
 * Wraps every signed-in page. A signed-out visitor goes to Sign In; while the session is still being
 * checked nothing is shown, so no page or data flashes up. This guard is for the person's experience only:
 * the API checks the sign-in and role on every request regardless (TAH-16).
 */
export function SignedInLayout() {
  const { status, me, meError, retryMe } = useAuth()

  if (status === 'loading') return null
  if (status === 'signed-out') return <Navigate to="/login" replace />

  return (
    <AppShell nav={<MainNav />} actions={<AccountActions />}>
      {me ? (
        <Outlet />
      ) : (
        // Signed in, but /api/me failed, so the role is unknown. A page shown now would give an Admin
        // the Viewer's screens with no explanation.
        <Notice role="alert">
          <p>We couldn't check your account.</p>
          <p className="text-destructive">{meError}</p>
          <Button variant="outline" onClick={retryMe}>
            Retry
          </Button>
        </Notice>
      )}
    </AppShell>
  )
}
