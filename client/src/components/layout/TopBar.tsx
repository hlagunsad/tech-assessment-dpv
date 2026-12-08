import { NavLink, useNavigate } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'

const roleLabels = { admin: 'Admin', viewer: 'Viewer' } as const

function navLinkClass({ isActive }: { isActive: boolean }) {
  return cn(
    'rounded-md px-2.5 py-1.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
    isActive ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
  )
}

/** The signed-in pages. The current one is marked (aria-current="page") by NavLink. */
export function MainNav() {
  return (
    <nav aria-label="Main" className="flex items-center gap-1">
      <NavLink to="/dashboard" className={navLinkClass}>
        Dashboard
      </NavLink>
      <NavLink to="/trips" className={navLinkClass}>
        Trips
      </NavLink>
    </nav>
  )
}

/** Who is signed in, and Sign out. */
export function AccountActions() {
  const { me, signOut } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <>
      {me && (
        <>
          {/* Hidden on phones to fit the bar; the role badge stays, and the email is still in its tooltip. */}
          <span className="hidden max-w-56 truncate text-sm text-muted-foreground sm:inline" title={me.email}>
            {me.email}
          </span>
          <Badge variant="secondary" title={me.email}>
            {roleLabels[me.role]}
          </Badge>
        </>
      )}
      <Button variant="outline" size="sm" onClick={handleSignOut}>
        Sign out
      </Button>
    </>
  )
}
