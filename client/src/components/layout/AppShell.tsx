import type { ReactNode } from 'react'
import { BrandMark } from '@/components/layout/BrandMark'

type AppShellProps = {
  children: ReactNode
  /** Main navigation: beside the app name from sm up, on its own row below it on phones. */
  nav?: ReactNode
  /** Right-hand side of the top bar (who is signed in, Sign out). */
  actions?: ReactNode
}

/**
 * The frame every screen sits in: a slim top bar and a centred content column.
 * On phones the top bar takes two rows (name and account first, navigation below) so nothing is cut off.
 */
export function AppShell({ children, nav, actions }: AppShellProps) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:h-14 sm:flex-nowrap sm:px-6 sm:py-0 lg:px-8">
          <BrandMark />
          {/* On phones the row is pulled left by the links' own padding, so their text lines up with the name. */}
          {nav && <div className="order-last -ml-2.5 w-full sm:order-none sm:ml-0 sm:w-auto">{nav}</div>}
          <div className="ml-auto flex items-center gap-2">{actions}</div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  )
}
