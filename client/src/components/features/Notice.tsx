import type { ReactNode } from 'react'

/** A message in place of a page's content: nothing to show yet, or a load that failed. */
export function Notice({ role, children }: { role?: 'alert'; children: ReactNode }) {
  return (
    <div role={role} className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-10 text-center text-sm">
      {children}
    </div>
  )
}
