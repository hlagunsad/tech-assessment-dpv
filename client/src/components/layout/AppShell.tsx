import type { ReactNode } from 'react'
import { RouteIcon } from 'lucide-react'

type AppShellProps = {
  children: ReactNode
  /** Right-hand side of the top bar. TAH-17 puts the navigation, the signed-in email and Sign out here. */
  actions?: ReactNode
}

/** The frame every screen sits in: a slim top bar and a centred content column. */
export function AppShell({ children, actions }: AppShellProps) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <span className="flex items-center gap-2 font-semibold">
            <RouteIcon className="size-5 text-primary" aria-hidden="true" />
            Transport Ops
          </span>
          <div className="flex items-center gap-2">{actions}</div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  )
}
